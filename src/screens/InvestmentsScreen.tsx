import { Deferred } from '../components/Deferred';
import { FD_CATEGORY, PPF_CATEGORY, RD_CATEGORY, SAVINGS_BOX_CATEGORY } from '../utils/investmentEntry';
import { AmountPromptModal } from '../components/AmountPromptModal';
import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, Text, TextInput, View } from 'react-native';
import { TouchableOpacity } from '../components/Touchable';
import { money } from '../components/UI';
import { AppIcon } from '../components/AppIcon';
import { useAppTheme } from '../theme/appTheme';
import { AiQuickLine } from '../components/AiQuickLine';
import { HisabPatch, HisabState, Investment } from '../types';
import { useHisabAction } from '../navigation/HisabAppContext';
import { localMonthISO } from '../utils/date';
import { useSheetBottomPadding } from '../components/useSheetBottomPadding';
import { styles } from './InvestmentsScreen.styles';
import { InvestmentFormModal } from './invest/InvestmentFormModal';
import { SipsTab } from './invest/SipsTab';
import { HoldingsTab } from './invest/HoldingsTab';

export const InvestmentsScreen = React.memo(function InvestmentsScreen({
  state,
  currentMonth,
  form,
  setForm,
  patch,
  addInvestment,
  paySip,
  removeInvestment,
  addToBox,
  takeFromBox,
  addFromLine,
}: {
  state: HisabState;
  currentMonth?: string;
  form: any;
  setForm: (form: any) => void;
  patch?: HisabPatch;
  addInvestment: (payload?: Partial<Investment> & { deductNow?: boolean }) => void;
  paySip: (inv: Investment) => void;
  removeInvestment: (id: string) => void;
  addToBox?: (inv: Investment, amount: number) => void;
  takeFromBox?: (inv: Investment, amount: number) => void;
  /** "Add with AI": one typed line; resolves to an error to show, or null when saved. */
  addFromLine?: (text: string) => Promise<string | null>;
}) {
  const theme = useAppTheme();
  const sheetBottomPadding = useSheetBottomPadding();
  const setActiveModalOpen = useHisabAction('setActiveModalOpen');
  const thisMonth = currentMonth || localMonthISO();
  const [addModalVisible, setAddModalVisible] = useState(false);

  React.useEffect(() => {
    setActiveModalOpen(addModalVisible);
    return () => {
      setActiveModalOpen(false);
    };
  }, [addModalVisible, setActiveModalOpen]);
  const [editingInvId, setEditingInvId] = useState<string | null>(null);
  // Savings box: the box and what to do (put money in or take it out).
  const [boxPrompt, setBoxPrompt] = useState<{ inv: Investment; mode: 'add' | 'take' } | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<'holdings' | 'sips' | 'allocation' | 'analytics'>('holdings');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPlatformFilter, setSelectedPlatformFilter] = useState<string>('all');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<'all' | 'active' | 'completed'>('all');

  // Local state form for adding/editing investments
  const [invForm, setInvForm] = useState({
    name: '',
    platform: 'Groww',
    category: 'Mutual Fund',
    type: 'SIP',
    status: 'active' as 'active' | 'completed',
    currentValue: '',
    totalInvested: '',
    monthlySip: '',
    notes: '',
    deductNow: true,
    interestRate: '',
    tenureMonths: '',
    targetAmount: '',
  });
  const isBox = invForm.category === SAVINGS_BOX_CATEGORY;
  const isFD = invForm.category === FD_CATEGORY;
  const isRD = invForm.category === RD_CATEGORY;
  // FD / RD / PPF are bank deposits: no broker, and an RD's monthly deposit replaces the SIP.
  const pickCategory = (cat: string) =>
    setInvForm({
      ...invForm,
      category: cat,
      type: cat === RD_CATEGORY ? 'RD' : cat === FD_CATEGORY || cat === PPF_CATEGORY ? 'Lump Sum' : invForm.type === 'RD' || invForm.type === 'Lump Sum' ? 'SIP' : invForm.type,
      platform: [FD_CATEGORY, RD_CATEGORY, PPF_CATEGORY].includes(cat) && ['Groww', 'Zerodha', 'Upstox'].includes(invForm.platform) ? '' : invForm.platform,
      monthlySip: cat === FD_CATEGORY || cat === SAVINGS_BOX_CATEGORY ? '' : invForm.monthlySip,
      ...(cat === SAVINGS_BOX_CATEGORY ? { type: 'Savings', platform: 'Home', interestRate: '', tenureMonths: '' } : {}),
    });

  // Active list of investments: use state.investments
  const displayInvestments: Investment[] = useMemo(() => {
    return state.investments || [];
  }, [state.investments]);

  // Overall Portfolio Totals
  const portfolioStats = useMemo(() => {
    let totalCurrent = 0;
    let totalInvested = 0;
    let totalMonthlySip = 0;
    let activeSipCount = 0;

    displayInvestments.forEach(inv => {
      const cur = Number(inv.currentValue) || 0;
      const invst = Number(inv.totalInvested) || cur;
      const sip = Number(inv.monthlySip) || 0;

      totalCurrent += cur;
      totalInvested += invst;
      if (sip > 0) {
        totalMonthlySip += sip;
        activeSipCount += 1;
      }
    });

    const netGain = totalCurrent - totalInvested;
    const returnPercent = totalInvested > 0 ? (netGain / totalInvested) * 100 : 0;
    const isPositive = netGain >= 0;

    return {
      totalCurrent,
      totalInvested,
      totalMonthlySip,
      activeSipCount,
      netGain,
      returnPercent,
      isPositive,
      holdingsCount: displayInvestments.length,
    };
  }, [displayInvestments]);

  // Platforms list for filtering
  const platforms = useMemo(() => {
    const set = new Set<string>();
    displayInvestments.forEach(i => {
      if (i.platform) set.add(i.platform);
    });
    return ['all', ...Array.from(set)];
  }, [displayInvestments]);

  // Filtered investments by query, platform, and status (all / active / completed)
  const filteredInvestments = useMemo(() => {
    let list = displayInvestments;
    if (selectedStatusFilter === 'active') {
      list = list.filter(i => i.status !== 'completed');
    } else if (selectedStatusFilter === 'completed') {
      list = list.filter(i => i.status === 'completed');
    }
    if (selectedPlatformFilter !== 'all') {
      list = list.filter(
        i => i.platform?.toLowerCase() === selectedPlatformFilter.toLowerCase()
      );
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        i =>
          i.name?.toLowerCase().includes(q) ||
          i.platform?.toLowerCase().includes(q) ||
          i.category?.toLowerCase().includes(q)
      );
    }
    return list;
  }, [displayInvestments, selectedStatusFilter, selectedPlatformFilter, searchQuery]);

  // Active SIP list
  const activeSipsList = useMemo(() => {
    return displayInvestments.filter(i => (Number(i.monthlySip) || 0) > 0);
  }, [displayInvestments]);

  // Toggle investment status between active and completed (all done)
  const handleToggleStatus = (inv: Investment) => {
    const nextStatus: 'active' | 'completed' = inv.status === 'completed' ? 'active' : 'completed';
    if (patch) {
      patch(current => ({
        investments: current.investments.map(i => (i.id === inv.id ? { ...i, status: nextStatus } : i)),
      }));
    }
    Alert.alert(
      nextStatus === 'completed' ? 'All Done! 🎉' : 'Reactivated 📈',
      `"${inv.name}" is now marked as ${nextStatus === 'completed' ? 'All Done / Completed' : 'Active'}.`
    );
  };

  // Mark all SIPs done for the month
  const handleMarkAllSipsDone = () => {
    const pendingSips = activeSipsList.filter(s => s.lastPaidMonth !== thisMonth);
    if (pendingSips.length === 0) {
      Alert.alert('All Done! 🎉', `All ${activeSipsList.length} monthly SIPs are already marked as completed for ${thisMonth}.`);
      return;
    }
    pendingSips.forEach(sip => {
      paySip(sip);
    });
    Alert.alert(
      'All SIPs Logged! 🚀',
      `Marked all ${pendingSips.length} pending SIPs as Done for ${thisMonth}.`
    );
  };

  // Category breakdown for Asset Allocation
  const categoryAllocation = useMemo(() => {
    const map: Record<string, number> = {};
    displayInvestments.forEach(i => {
      const cat = i.category || 'Mutual Fund';
      map[cat] = (map[cat] || 0) + (Number(i.currentValue) || 0);
    });
    const total = portfolioStats.totalCurrent || 1;
    return Object.entries(map).map(([name, value]) => ({
      name,
      value,
      percent: ((value / total) * 100).toFixed(1),
    }));
  }, [displayInvestments, portfolioStats.totalCurrent]);

  // Platform breakdown for Asset Allocation
  const platformAllocation = useMemo(() => {
    const map: Record<string, number> = {};
    displayInvestments.forEach(i => {
      const plat = i.platform || 'Other';
      map[plat] = (map[plat] || 0) + (Number(i.currentValue) || 0);
    });
    const total = portfolioStats.totalCurrent || 1;
    return Object.entries(map).map(([name, value]) => ({
      name,
      value,
      percent: ((value / total) * 100).toFixed(1),
    }));
  }, [displayInvestments, portfolioStats.totalCurrent]);

  // Asset Theme Color helper
  const getAssetColorTheme = (category?: string, platform?: string, name?: string) => {
    const text = `${category || ''} ${platform || ''} ${name || ''}`.toLowerCase();
    if (text.includes('hospital') || text.includes('pharma') || text.includes('health')) {
      return { bg: '#0891b2', lightBg: theme.dark ? '#083344' : '#cffafe', color: '#06b6d4', emoji: '🏥' };
    }
    if (text.includes('ipo')) {
      return { bg: '#0284c7', lightBg: theme.dark ? '#082f49' : '#e0f2fe', color: '#0284c7', emoji: '🚀' };
    }
    if (text.includes('f&o') || text.includes('option') || text.includes('deriv') || text.includes('trading')) {
      return { bg: '#d97706', lightBg: theme.dark ? '#451a03' : '#fef3c7', color: '#f59e0b', emoji: '⚡' };
    }
    if (text.includes('bluechip') || text.includes('tata') || text.includes('hdfc') || text.includes('sbi')) {
      return { bg: '#2563eb', lightBg: theme.dark ? '#1e1b4b' : '#dbeafe', color: '#3b82f6', emoji: '💎' };
    }
    if (text.includes('mutual') || text.includes('mf') || text.includes('fund') || text.includes('index')) {
      return { bg: '#7c3aed', lightBg: theme.dark ? '#2e1065' : '#ede9fe', color: '#8b5cf6', emoji: '📊' };
    }
    if (text.includes('equity') || text.includes('stock')) {
      return { bg: '#059669', lightBg: theme.dark ? '#064e3b' : '#d1fae5', color: '#10b981', emoji: '📈' };
    }
    if (text.includes('crypto') || text.includes('gold') || text.includes('silver')) {
      return { bg: '#ca8a04', lightBg: theme.dark ? '#422006' : '#fef9c3', color: '#eab308', emoji: '🪙' };
    }
    return { bg: '#059669', lightBg: theme.dark ? '#064e3b' : '#d1fae5', color: '#10b981', emoji: '💼' };
  };

  // Handlers for Add / Edit Modal
  const openAddModal = () => {
    setEditingInvId(null);
    setInvForm({
      name: '',
      platform: 'Groww',
      category: 'Mutual Fund',
      type: 'SIP',
      status: 'active',
      currentValue: '',
      totalInvested: '',
      monthlySip: '',
      notes: '',
      deductNow: true,
      interestRate: '',
      tenureMonths: '',
      targetAmount: '',
    });
    setAddModalVisible(true);
  };

  const openEditModal = (inv: Investment) => {
    setEditingInvId(inv.id);
    setInvForm({
      name: inv.name || '',
      platform: inv.platform || 'Groww',
      category: inv.category || 'Mutual Fund',
      type: inv.type || 'SIP',
      status: (inv.status as 'active' | 'completed') || 'active',
      currentValue: inv.currentValue?.toString() || '',
      totalInvested: inv.totalInvested?.toString() || '',
      monthlySip: inv.monthlySip?.toString() || '',
      notes: '',
      deductNow: false,
      interestRate: inv.interestRate ? String(inv.interestRate) : '',
      tenureMonths: inv.tenureMonths ? String(inv.tenureMonths) : '',
      targetAmount: inv.targetAmount ? String(inv.targetAmount) : '',
    });
    setAddModalVisible(true);
  };

  const handleSaveInvestment = () => {
    if (!invForm.name.trim()) {
      Alert.alert('Asset Name Required', 'Please enter the name of the stock, fund or asset.');
      return;
    }
    const sipVal = parseFloat(invForm.monthlySip) || 0;
    const rateVal = isFD || isRD ? parseFloat(invForm.interestRate) || 0 : 0;
    const tenureVal = isFD || isRD ? Math.round(parseFloat(invForm.tenureMonths) || 0) : 0;
    // An RD's first deposit is the monthly amount when nothing else is entered; FD value starts at
    // the amount deposited.
    const invVal = parseFloat(invForm.totalInvested) || parseFloat(invForm.currentValue) || (isRD ? sipVal : 0);
    const curVal = parseFloat(invForm.currentValue) || invVal;

    const targetVal = isBox ? parseFloat(invForm.targetAmount) || 0 : 0;
    if (isBox && editingInvId && patch) {
      // A box's amount changes only through Add money / Take out (each is an entry); edit name and target.
      patch(current => ({ investments: current.investments.map(i =>
        i.id === editingInvId ? { ...i, name: invForm.name.trim(), targetAmount: targetVal || undefined, status: invForm.status || 'active' } : i) }));
      setAddModalVisible(false);
      return;
    }
    if (isBox && typeof addInvestment === 'function') {
      addInvestment({
        name: invForm.name.trim(),
        platform: 'Home',
        category: SAVINGS_BOX_CATEGORY,
        type: 'Savings',
        status: 'active',
        currentValue: invVal,
        totalInvested: invVal,
        monthlySip: 0,
        deductNow: invForm.deductNow,
        ...(targetVal ? { targetAmount: targetVal } : {}),
      });
      setAddModalVisible(false);
      return;
    }

    if (editingInvId && patch) {
      patch(current => ({ investments: current.investments.map(i =>
        i.id === editingInvId
          ? {
              ...i,
              name: invForm.name.trim(),
              platform: invForm.platform,
              category: invForm.category,
              type: invForm.type,
              status: invForm.status || 'active',
              currentValue: curVal,
              totalInvested: invVal,
              monthlySip: sipVal,
              interestRate: rateVal || undefined,
              tenureMonths: tenureVal || undefined,
            }
          : i
      ) }));
      setAddModalVisible(false);
      return;
    }

    if (typeof addInvestment === 'function') {
      addInvestment({
        name: invForm.name.trim(),
        platform: invForm.platform,
        category: invForm.category,
        type: invForm.type,
        status: invForm.status || 'active',
        currentValue: curVal,
        totalInvested: invVal,
        monthlySip: sipVal,
        deductNow: invForm.deductNow,
        interestRate: rateVal || undefined,
        tenureMonths: tenureVal || undefined,
      });
    }

    setAddModalVisible(false);
  };

  // The app asks before deleting, including whether to remove its entries in Daily Hisab.
  const handleDeleteInvestment = (inv: Investment) => removeInvestment(inv.id);

  const handlePaySipAction = (inv: Investment) => {
    paySip(inv);
  };

  return (
    <View style={styles.container}>
      {boxPrompt && addToBox && takeFromBox ? (
        <AmountPromptModal
          title={boxPrompt.mode === 'add' ? `Add money to ${boxPrompt.inv.name}` : `Take out of ${boxPrompt.inv.name}`}
          message={boxPrompt.mode === 'add'
            ? 'It comes out of your balance and goes into the box.'
            : `Goes back into your balance. Inside now: ${money(boxPrompt.inv.currentValue || 0, state.currency)}.`}
          confirmLabel={boxPrompt.mode === 'add' ? 'Add to box' : 'Take out'}
          max={boxPrompt.mode === 'take' ? boxPrompt.inv.currentValue || 0 : undefined}
          onConfirm={amount => (boxPrompt.mode === 'add' ? addToBox(boxPrompt.inv, amount) : takeFromBox(boxPrompt.inv, amount))}
          onClose={() => setBoxPrompt(null)}
        />
      ) : null}
      {addFromLine ? (
        <AiQuickLine
          placeholder="e.g. FD 50000 SBI 7% 1 year"
          examples={['FD 50000 SBI 7% 1 year', 'home savings box 5000 target 50000', 'RD 2000 monthly Post Office 2 years', 'SIP 5000 monthly Axis Bluechip', 'old FD 1 lakh HDFC']}
          onSubmit={addFromLine}
        />
      ) : null}

      {/* 1. PORTFOLIO WEALTH OVERVIEW HERO CARD */}
      <View style={[styles.heroCard, { backgroundColor: theme.hero, borderColor: theme.heroBorder, shadowColor: theme.hero }]}>
        {/* Top Tag Row */}
        <View style={styles.heroTopRow}>
          <View style={styles.heroBadge}>
            <Text style={styles.heroBadgeIcon}>📈</Text>
            <Text style={styles.heroBadgeText}>PORTFOLIO WEALTH</Text>
          </View>
          <View
            style={[
              styles.heroStatusPill,
              { backgroundColor: portfolioStats.totalInvested <= 0 ? 'rgba(255, 255, 255, 0.16)' : portfolioStats.isPositive ? 'rgba(34, 197, 94, 0.2)' : 'rgba(239, 68, 68, 0.2)' },
            ]}
          >
            <Text
              style={[
                styles.heroStatusText,
                { color: portfolioStats.totalInvested <= 0 ? 'rgba(255, 255, 255, 0.9)' : portfolioStats.isPositive ? '#4ade80' : '#f87171' },
              ]}
            >
              {portfolioStats.totalInvested <= 0 ? 'No holdings yet' : portfolioStats.netGain === 0 ? '● Break-even' : portfolioStats.isPositive ? '▲ In Profit' : '▼ Net Loss'}
            </Text>
          </View>
        </View>

        {/* Big Net Worth Amount */}
        <View style={styles.heroAmountRow}>
          <Text style={styles.heroAmount} numberOfLines={1}>
            {money(portfolioStats.totalCurrent, state.currency)}
          </Text>
          <View
            style={[
              styles.gainBadge,
              { backgroundColor: portfolioStats.isPositive ? '#dcfce7' : '#fee2e2' },
            ]}
          >
            <AppIcon
              name={portfolioStats.isPositive ? 'arrow-up' : 'arrow-down'}
              size={11}
              color={portfolioStats.isPositive ? theme.success : '#b91c1c'}
            />
            <Text
              style={[
                styles.gainBadgeText,
                { color: portfolioStats.isPositive ? theme.success : '#b91c1c' },
              ]}
            >
              {portfolioStats.isPositive ? '+' : ''}
              {portfolioStats.returnPercent.toFixed(2)}%
            </Text>
          </View>
        </View>

        {/* 3 Metrics Strip */}
        <View style={styles.heroMetricsStrip}>
          <View style={styles.heroMetricCol}>
            <Text style={styles.heroMetricLabel}>Total Invested</Text>
            <Text style={styles.heroMetricVal}>
              {money(portfolioStats.totalInvested, state.currency)}
            </Text>
          </View>
          <View style={styles.heroMetricDivider} />
          <View style={styles.heroMetricCol}>
            <Text style={styles.heroMetricLabel}>Total Returns</Text>
            <Text
              style={[
                styles.heroMetricVal,
                { color: portfolioStats.isPositive ? '#4ade80' : '#f87171' },
              ]}
            >
              {portfolioStats.isPositive ? '+' : ''}
              {money(portfolioStats.netGain, state.currency)}
            </Text>
          </View>
          <View style={styles.heroMetricDivider} />
          <View style={styles.heroMetricCol}>
            <Text style={styles.heroMetricLabel}>Monthly SIP</Text>
            <Text style={styles.heroMetricVal}>
              {money(portfolioStats.totalMonthlySip, state.currency)}
            </Text>
          </View>
        </View>

        {/* Visual Allocation Segment Bar */}
        <View style={styles.allocationBarTrack}>
          <View style={[styles.allocationSegment, { flex: 45, backgroundColor: '#38bdf8' }]} />
          <View style={[styles.allocationSegment, { flex: 35, backgroundColor: '#818cf8' }]} />
          <View style={[styles.allocationSegment, { flex: 12, backgroundColor: '#fbbf24' }]} />
          <View style={[styles.allocationSegment, { flex: 8, backgroundColor: theme.danger }]} />
        </View>
      </View>

      {/* 2. TOP 3 KPI SUMMARY CARDS (Balanced Vertical Stack) */}
      <View style={styles.kpiCardsRow}>
        {/* Total Holdings Card */}
        <View
          style={[
            styles.kpiCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.borderSoft || theme.border,
            },
          ]}
        >
          <View
            style={[
              styles.kpiIconBox,
              {
                backgroundColor: theme.accentSoft,
                borderColor: theme.accentSoft,
              },
            ]}
          >
            <Text style={styles.kpiIconEmoji}>💼</Text>
          </View>
          <Text style={[styles.kpiTitle, { color: theme.subtle }]} numberOfLines={1}>
            Holdings
          </Text>
          <Text style={[styles.kpiAmountBlue, { color: theme.accent }]} numberOfLines={1}>
            {portfolioStats.holdingsCount} Assets
          </Text>
          <Text style={[styles.kpiSubText, { color: theme.subtle }]} numberOfLines={1}>
            Across {platforms.length - 1 || 2} platforms
          </Text>
        </View>

        {/* Monthly SIP Card */}
        <View
          style={[
            styles.kpiCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.borderSoft || theme.border,
            },
          ]}
        >
          <View
            style={[
              styles.kpiIconBox,
              {
                backgroundColor: theme.primarySoft,
                borderColor: theme.primarySoft,
              },
            ]}
          >
            <Text style={styles.kpiIconEmoji}>🔄</Text>
          </View>
          <Text style={[styles.kpiTitle, { color: theme.subtle }]} numberOfLines={1}>
            Monthly SIP
          </Text>
          <Text style={[styles.kpiAmountPurple, { color: theme.primary }]} numberOfLines={1}>
            {money(portfolioStats.totalMonthlySip, state.currency)}
          </Text>
          <Text style={[styles.kpiSubText, { color: theme.subtle }]} numberOfLines={1}>
            {portfolioStats.activeSipCount} active SIPs
          </Text>
        </View>

        {/* Total Returns Card */}
        <View
          style={[
            styles.kpiCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.borderSoft || theme.border,
            },
          ]}
        >
          <View
            style={[
              styles.kpiIconBox,
              {
                backgroundColor: portfolioStats.isPositive
                  ?theme.successSoft:theme.dangerSoft,
                borderColor: portfolioStats.isPositive
                  ?theme.successSoft:theme.dangerSoft,
              },
            ]}
          >
            <Text style={styles.kpiIconEmoji}>{portfolioStats.isPositive ? '📈' : '📉'}</Text>
          </View>
          <Text style={[styles.kpiTitle, { color: theme.subtle }]} numberOfLines={1}>
            Total Gain
          </Text>
          <Text
            style={[
              styles.kpiAmountGreen,
              { color: portfolioStats.isPositive ? theme.success : theme.danger },
            ]}
            numberOfLines={1}
          >
            {portfolioStats.isPositive ? '+' : ''}
            {money(portfolioStats.netGain, state.currency)}
          </Text>
          <Text style={[styles.kpiSubText, { color: theme.subtle }]} numberOfLines={1}>
            {portfolioStats.isPositive ? '+' : ''}{portfolioStats.returnPercent.toFixed(1)}% return
          </Text>
        </View>
      </View>

      {/* 3. SECTION CONTROL HEADER & SUB-TABS */}
      <View
        style={[
          styles.controlCard,
          {
            backgroundColor: theme.surface,
            borderColor: theme.borderSoft || theme.border,
          },
        ]}
      >
        {/* Top Row: Title + Add Asset Button */}
        <View style={styles.sectionHeaderRow}>
          <View>
            <Text style={[styles.sectionHeading, { color: theme.text }]}>Portfolio Management</Text>
            <Text style={[styles.sectionSubHeading, { color: theme.subtle }]}>
              {portfolioStats.holdingsCount} assets • {money(portfolioStats.totalMonthlySip, state.currency)}/mo SIP
            </Text>
          </View>
          <TouchableOpacity
            onPress={openAddModal}
            style={[styles.addNewAssetBtn, { backgroundColor: theme.primary }]}
            activeOpacity={0.85}
          >
            <AppIcon name="plus" size={13} color="#ffffff" />
            <Text style={styles.addNewAssetBtnText}>Add Asset</Text>
          </TouchableOpacity>
        </View>

        {/* 4 Segmented Navigation Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.subTabsScrollContent}
          keyboardShouldPersistTaps="always"
        >
          {[
            { key: 'holdings', label: `Holdings (${portfolioStats.holdingsCount})`, icon: '📊' },
            { key: 'sips', label: `SIPs (${portfolioStats.activeSipCount})`, icon: '🔄' },
            { key: 'allocation', label: 'Allocation', icon: '🥧' },
            { key: 'analytics', label: 'Compounding', icon: '🚀' },
          ].map(tab => {
            const active = activeSubTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                onPress={() => setActiveSubTab(tab.key as any)}
                style={[
                  styles.subTabPill,
                  active
                    ? { backgroundColor: theme.primary }
                    : { backgroundColor: theme.surfaceAlt || 'rgba(148, 163, 184, 0.1)', borderColor: theme.borderSoft || theme.border, borderWidth: 1 },
                ]}
                activeOpacity={0.75}
              >
                <Text style={styles.subTabPillIcon}>{tab.icon}</Text>
                <Text
                  style={[
                    styles.subTabPillText,
                    { color: active ? '#ffffff' : theme.text, fontWeight: active ? '800' : '600' },
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Search Bar & Platform Filters (when on Holdings or SIPs tab) */}
        {(activeSubTab === 'holdings' || activeSubTab === 'sips') && (
          <View style={styles.searchAndPlatformFilterBox}>
            <View
              style={[
                styles.searchBarBox,
                {
                  backgroundColor: theme.surfaceAlt || 'rgba(148, 163, 184, 0.08)',
                  borderColor: theme.borderSoft || theme.border,
                },
              ]}
            >
              <AppIcon name="search" size={15} color={theme.subtle} />
              <TextInput
                style={[styles.searchInputText, { color: theme.text }]}
                placeholder="Search stock, fund, platform..."
                placeholderTextColor={theme.subtle}
                value={searchQuery}
                onChangeText={setSearchQuery}
                clearButtonMode="while-editing"
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <AppIcon name="close" size={13} color={theme.subtle} />
                </TouchableOpacity>
              )}
            </View>

            {/* Status Filter Horizontal Chips (All / Active / All Done) */}
            <View style={styles.statusChipsRow}>
              {[
                { key: 'all', label: `All (${displayInvestments.length})` },
                { key: 'active', label: `Active (${displayInvestments.filter(i => i.status !== 'completed').length})` },
                { key: 'completed', label: `All Done ✅ (${displayInvestments.filter(i => i.status === 'completed').length})` },
              ].map(st => {
                const isSelected = selectedStatusFilter === st.key;
                return (
                  <TouchableOpacity
                    key={st.key}
                    onPress={() => setSelectedStatusFilter(st.key as any)}
                    style={[
                      styles.statusChip,
                      isSelected
                        ? { backgroundColor: st.key === 'completed' ? theme.success : theme.primary, borderColor: st.key === 'completed' ? theme.success : theme.primary }
                        : { backgroundColor: theme.surfaceAlt || 'rgba(148, 163, 184, 0.08)', borderColor: theme.borderSoft || theme.border },
                    ]}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.statusChipText,
                        { color: isSelected ? '#ffffff' : theme.subtle, fontWeight: isSelected ? '800' : '600' },
                      ]}
                    >
                      {st.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Platform Filter Horizontal Chips */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.platformChipsScroll}
              keyboardShouldPersistTaps="always"
            >
              {platforms.map(plat => {
                const isSelected = selectedPlatformFilter === plat;
                return (
                  <TouchableOpacity
                    key={plat}
                    onPress={() => setSelectedPlatformFilter(plat)}
                    style={[
                      styles.platformChip,
                      isSelected
                        ? { backgroundColor: theme.primary }
                        : { backgroundColor: theme.surfaceAlt || 'rgba(148, 163, 184, 0.08)', borderColor: theme.borderSoft || theme.border, borderWidth: 1 },
                    ]}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.platformChipText,
                        { color: isSelected ? '#ffffff' : theme.subtle, fontWeight: isSelected ? '800' : '600' },
                      ]}
                    >
                      {plat === 'all' ? 'All Platforms' : plat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}
      </View>

      {/* Lists draw a frame after the page opens, so opening it is instant. */}
      <Deferred minHeight={320}>
      {/* 4. TAB CONTENT 1: HOLDINGS LIST */}
      <HoldingsTab activeSubTab={activeSubTab} filteredInvestments={filteredInvestments} theme={theme} searchQuery={searchQuery} openAddModal={openAddModal} getAssetColorTheme={getAssetColorTheme} state={state} addToBox={addToBox} takeFromBox={takeFromBox} setBoxPrompt={setBoxPrompt} handleToggleStatus={handleToggleStatus} handlePaySipAction={handlePaySipAction} openEditModal={openEditModal} handleDeleteInvestment={handleDeleteInvestment} />

      {/* 5. TAB CONTENT 2: SIPs TRACKER */}
      <SipsTab activeSubTab={activeSubTab} theme={theme} portfolioStats={portfolioStats} state={state} handleMarkAllSipsDone={handleMarkAllSipsDone} activeSipsList={activeSipsList} openAddModal={openAddModal} thisMonth={thisMonth} handlePaySipAction={handlePaySipAction} handleToggleStatus={handleToggleStatus} />

      {/* 6. TAB CONTENT 3: ASSET ALLOCATION */}
      {activeSubTab === 'allocation' && (
        <View style={styles.listContainer}>
          {/* Category Distribution Card */}
          <View
            style={[
              styles.allocationCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.borderSoft || theme.border,
              },
            ]}
          >
            <View style={styles.allocationCardHeader}>
              <Text style={[styles.allocationCardTitle, { color: theme.text }]}>
                Asset Class Breakdown
              </Text>
              <Text style={[styles.allocationCardSub, { color: theme.subtle }]}>
                Portfolio Diversity
              </Text>
            </View>

            <View style={styles.allocationBarsList}>
              {categoryAllocation.map(cat => (
                <View key={cat.name} style={styles.allocationRow}>
                  <View style={styles.allocationRowTop}>
                    <Text style={[styles.allocationName, { color: theme.text }]}>{cat.name}</Text>
                    <Text style={[styles.allocationVal, { color: theme.text }]}>
                      {money(cat.value, state.currency)} ({cat.percent}%)
                    </Text>
                  </View>
                  <View style={styles.allocationProgressTrack}>
                    <View
                      style={[
                        styles.allocationProgressBar,
                        {
                          width: `${Math.min(100, Math.max(8, parseFloat(cat.percent)))}%`,
                          backgroundColor: theme.primary,
                        },
                      ]}
                    />
                  </View>
                </View>
              ))}
            </View>
          </View>

          {/* Platform Distribution Card */}
          <View
            style={[
              styles.allocationCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.borderSoft || theme.border,
              },
            ]}
          >
            <View style={styles.allocationCardHeader}>
              <Text style={[styles.allocationCardTitle, { color: theme.text }]}>
                Broker & Platform Spread
              </Text>
              <Text style={[styles.allocationCardSub, { color: theme.subtle }]}>
                Account Distribution
              </Text>
            </View>

            <View style={styles.allocationBarsList}>
              {platformAllocation.map(plat => (
                <View key={plat.name} style={styles.allocationRow}>
                  <View style={styles.allocationRowTop}>
                    <Text style={[styles.allocationName, { color: theme.text }]}>{plat.name}</Text>
                    <Text style={[styles.allocationVal, { color: theme.text }]}>
                      {money(plat.value, state.currency)} ({plat.percent}%)
                    </Text>
                  </View>
                  <View style={styles.allocationProgressTrack}>
                    <View
                      style={[
                        styles.allocationProgressBar,
                        {
                          width: `${Math.min(100, Math.max(8, parseFloat(plat.percent)))}%`,
                          backgroundColor: '#06b6d4',
                        },
                      ]}
                    />
                  </View>
                </View>
              ))}
            </View>
          </View>
        </View>
      )}

      {/* 7. TAB CONTENT 4: COMPOUNDING & PROJECTIONS */}
      {activeSubTab === 'analytics' && (
        <View style={styles.listContainer}>
          <View
            style={[
              styles.analyticsCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.borderSoft || theme.border,
              },
            ]}
          >
            <View style={styles.analyticsHeader}>
              <Text style={{ fontSize: 24 }}>🚀</Text>
              <View>
                <Text style={[styles.analyticsTitle, { color: theme.text }]}>
                  SIP Wealth Growth Projections
                </Text>
                <Text style={[styles.analyticsSub, { color: theme.subtle }]}>
                  Assuming 12% expected annual CAGR with {money(portfolioStats.totalMonthlySip, state.currency)}/mo SIP
                </Text>
              </View>
            </View>

            <View style={styles.projectionsGrid}>
              <View
                style={[
                  styles.projectionBox,
                  { backgroundColor: theme.surface },
                ]}
              >
                <Text style={[styles.projectionYear, { color: theme.accent }]}>
                  1 Year
                </Text>
                <Text style={[styles.projectionAmount, { color: theme.text }]}>
                  {money(portfolioStats.totalCurrent + portfolioStats.totalMonthlySip * 12 * 1.06, state.currency)}
                </Text>
                <Text style={[styles.projectionGain, { color: theme.success }]}>+12% return</Text>
              </View>

              <View
                style={[
                  styles.projectionBox,
                  { backgroundColor: theme.surface },
                ]}
              >
                <Text style={[styles.projectionYear, { color: theme.primary }]}>
                  3 Years
                </Text>
                <Text style={[styles.projectionAmount, { color: theme.text }]}>
                  {money(portfolioStats.totalCurrent * 1.4 + portfolioStats.totalMonthlySip * 36 * 1.2, state.currency)}
                </Text>
                <Text style={[styles.projectionGain, { color: theme.success }]}>Compounded 3Y</Text>
              </View>

              <View
                style={[
                  styles.projectionBox,
                  { backgroundColor: theme.successSoft },
                ]}
              >
                <Text style={[styles.projectionYear, { color: theme.success }]}>
                  5 Years
                </Text>
                <Text style={[styles.projectionAmount, { color: theme.text }]}>
                  {money(portfolioStats.totalCurrent * 1.76 + portfolioStats.totalMonthlySip * 60 * 1.35, state.currency)}
                </Text>
                <Text style={[styles.projectionGain, { color: theme.success }]}>Power of SIP 🚀</Text>
              </View>
            </View>
          </View>
        </View>
      )}

      </Deferred>
      {/* 8. ADD / EDIT INVESTMENT MODAL BOTTOM SHEET */}
      <InvestmentFormModal addModalVisible={addModalVisible} setAddModalVisible={setAddModalVisible} sheetBottomPadding={sheetBottomPadding} theme={theme} editingInvId={editingInvId} invForm={invForm} pickCategory={pickCategory} setInvForm={setInvForm} isBox={isBox} isFD={isFD} isRD={isRD} state={state} handleSaveInvestment={handleSaveInvestment} />
    </View>
  );
});
