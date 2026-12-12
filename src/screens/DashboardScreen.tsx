import { SpendDonut } from '../components/SpendDonut';
import { Deferred } from '../components/Deferred';

const DONUT_SIZE = 150;
import { DailyActivityChart } from '../components/DailyActivityChart';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, Share, Text, TextInput, View } from 'react-native';
import { TouchableOpacity } from '../components/Touchable';
import { AppIcon, IconName } from '../components/AppIcon';
import { money } from '../components/UI';
import { useAppTheme } from '../theme/appTheme';
import { FinanceInsight, HisabState, Tab, Transaction } from '../types';
import { useHisabAction } from '../navigation/HisabAppContext';
import { LedgerSummary, monthSummary, netOf } from '../utils/ledger';
import { fromPaise, toPaise } from '../utils/money';
import { formatMonthLabel, localDateISO } from '../utils/date';
import { useSheetBottomPadding } from '../components/useSheetBottomPadding';
import { shareMonthReport } from '../services/shareMonthReport';
import { WellthTodayCard } from '../components/WellthTodayCard';
import { cmpStr } from '../utils/fastFormat';
import { styles } from './DashboardScreen.styles';
import { ImportCsvModal } from './dashboard/ImportCsvModal';
import { YearlyReportModal } from './dashboard/YearlyReportModal';
import { MerchantReportModal } from './dashboard/MerchantReportModal';
import { RecentTransactions } from './dashboard/RecentTransactions';
import { CashFlowCard } from './dashboard/CashFlowCard';

export const DashboardScreen = React.memo(function DashboardScreen({
  state,
  currentMonth,
  metrics,
  ledger,
  categories,
  quickText,
  setQuickText,
  isRecording,
  isTranscribing,
  saveSmartEntry,
  startRecording,
  stopRecording,
  shiftMonth,
  setMonth,
  removeTransaction,
  editTransaction,
  insights = [],
  onOpenTab,
  onSelectCategory,
  onSelectDay,
  onAddTransaction,
  pendingBackupCount = 0,
  onBackUpNow,
}: {
  state: HisabState;
  currentMonth: string;
  ledger: LedgerSummary;
  metrics: {
    totalIncome: number;
    totalExpenses: number;
    totalInvestments?: number;
    portfolio: number;
    outstanding: number;
    net: number;
    emiDue: number;
    totalEmisPaid: number;
    allTimeIncome?: number;
    allTimeExpenses?: number;
    allTimeBalance?: number;
    totalMoney?: number;
    goalsSaved?: number;
    /** Everything the credit cards owe now. */
    cardDue?: number;
  };
  categories: string[];
  quickText: string;
  setQuickText: (text: string) => void;
  isRecording: boolean;
  isTranscribing: boolean;
  saveSmartEntry: (text?: string) => void;
  startRecording: () => void;
  stopRecording: () => void;
  shiftMonth: (direction: number) => void;
  setMonth?: (monthYear: string) => void;
  removeTransaction: (id: string) => void;
  editTransaction?: (tx: HisabState['transactions'][number]) => void;
  insights?: FinanceInsight[];
  onOpenTab?: (tab: Tab) => void;
  onSelectCategory?: (category: string) => void;
  onSelectDay?: (dateISO: string, typeName?: string) => void;
  onAddTransaction?: () => void;
  /** Records not yet confirmed in the cloud; shows a warning with Back up now. */
  pendingBackupCount?: number;
  onBackUpNow?: () => void;
}) {
  const theme = useAppTheme();
  const sheetBottomPadding = useSheetBottomPadding();
  const setActiveModalOpen = useHisabAction('setActiveModalOpen');
  const setPhonePeModalOpen = useHisabAction('setPhonePeModalOpen');

  // Report & Modal states
  const [activeReportModal, setActiveReportModal] = useState<
    'merchant' | 'yearly' | 'bank_csv' | null
  >(null);

  React.useEffect(() => {
    setActiveModalOpen(Boolean(activeReportModal));
    return () => {
      setActiveModalOpen(false);
    };
  }, [activeReportModal, setActiveModalOpen]);

  const handleSave = () => {
    const textToSave = quickText.trim();
    if (!textToSave) return;
    setQuickText('');
    saveSmartEntry(textToSave);
  };

  // 1. CALCULATE FINANCIAL METRICS & TRANSACTIONS
  const monthTxs = useMemo(() => {
    return state.transactions.filter(t => (t.date || '').startsWith(currentMonth));
  }, [state.transactions, currentMonth]);

  const transactionsToDisplay: Transaction[] = useMemo(() => {
    return [...state.transactions].sort((a, b) => {
      const dateA = a.date || '';
      const dateB = b.date || '';
      if (dateB !== dateA) return dateA < dateB ? 1 : -1;
      return cmpStr(String(b.id || ''), String(a.id || ''));
    });
  }, [state.transactions]);

  // Compute 4 KPI values strictly from real ledger metrics
  const monthIncome = metrics.totalIncome || 0;
  const monthDailyExpenses = metrics.totalExpenses || 0;
  const monthEmisPaid = metrics.totalEmisPaid || 0;
  const monthTotalExpenses = monthDailyExpenses + monthEmisPaid;

  // Net of every month before this one, from the per-month ledger summary (no full scans).
  const previousMonthCarryover = useMemo(() => {
    let paise = 0;
    ledger.months.forEach((m, key) => {
      if (key < currentMonth) paise += toPaise(netOf(m.totals));
    });
    return fromPaise(paise);
  }, [ledger, currentMonth]);

  // Money in the bank: past months carried in + this month's bank in/out, where card spends wait
  // for the bill payment.
  const cardDuesTotal = metrics.cardDue || 0;
  const monthBankNet = netOf(monthSummary(ledger, currentMonth).totals);
  // Card dues are owed but not gone yet: they come out when the bill is paid, so they are not taken off here.
  const moneyAvailableThisCycle = previousMonthCarryover + monthBankNet;

  const monthInvested = metrics.totalInvestments || 0;

  const exactCurrentBalance = metrics.allTimeBalance !== undefined ? metrics.allTimeBalance : 0;

  // 2. CATEGORY BREAKDOWN (exact real math across current cycle expenses)
  const categoryData = useMemo(() => {
    const expensesByCategory: Record<string, number> = {};

    monthTxs.forEach(t => {
      if (t.type === 'expense') {
        const cat = (t.category || 'Others').trim();
        expensesByCategory[cat] = (expensesByCategory[cat] || 0) + Number(t.amount || 0);
      }
    });

    const categoriesList = Object.keys(expensesByCategory).sort(
      (a, b) => expensesByCategory[b] - expensesByCategory[a]
    );

    const totalExp = categoriesList.reduce((acc, cat) => acc + (expensesByCategory[cat] || 0), 0);

    const colorPalette = [
      theme.primary,
      theme.success,
      theme.warning,
      theme.danger,
      theme.primary,
      '#06b6d4',
      '#ec4899',
      '#14b8a6',
      theme.warning,
    ];

    return categoriesList.map((cat, idx) => {
      const amount = expensesByCategory[cat] || 0;
      const percentage = totalExp > 0 ? Math.round((amount / totalExp) * 100) : 0;
      const color = colorPalette[idx % colorPalette.length];
      return { category: cat, amount, percentage, color };
    });
  }, [monthTxs, theme.primary, theme.success, theme.warning, theme.danger]);

  // 3. MONTH OVER MONTH (MoM) TREND DATA (Dynamic 6-month historical roll)
  const momTrendData = useMemo(() => {
    const [yearStr, monthStr] = currentMonth.split('-');
    const curYear = Number(yearStr) || new Date().getFullYear();
    const curMonth = Number(monthStr) || (new Date().getMonth() + 1);

    const months: Array<{ month: string; income: number; outflow: number }> = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(curYear, curMonth - 1 - i, 1);
      const mStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const t = monthSummary(ledger, mStr).totals;
      const outflow = fromPaise(toPaise(t.expense) + toPaise(t.emi) + toPaise(t.investment));
      months.push({ month: mStr, income: t.income, outflow });
    }
    return months;
  }, [ledger, currentMonth]);

  // Cash Flow Breakdown Dynamic Scale
  const cashFlowChartScale = useMemo(() => {
    const highestVal = Math.max(
      monthIncome,
      monthDailyExpenses,
      monthInvested,
      monthEmisPaid,
      1000
    );
    const stepUnit = highestVal > 100000 ? 50000 : highestVal > 50000 ? 20000 : 10000;
    const roundedMax = Math.ceil((highestVal * 1.2) / stepUnit) * stepUnit || 60000;
    const step2 = Math.round((roundedMax * 2) / 3);
    const step1 = Math.round(roundedMax / 3);

    const formatCompact = (amt: number) => {
      if (amt <= 0) return '₹0';
      if (amt >= 100000) {
        const l = amt / 100000;
        return `₹${l % 1 === 0 ? l : l.toFixed(1)}L`;
      }
      if (amt >= 1000) {
        const k = amt / 1000;
        return `₹${k % 1 === 0 ? k : k.toFixed(1)}k`;
      }
      return `₹${amt}`;
    };

    return {
      maxScale: roundedMax,
      yLabels: [
        formatCompact(roundedMax),
        formatCompact(step2),
        formatCompact(step1),
        '₹0',
      ],
      formatCompact,
    };
  }, [monthIncome, monthDailyExpenses, monthInvested, monthEmisPaid]);

  const quickSuggestions = [
    '☕ Tea ₹20',
    '🛒 Groceries ₹450',
    '⛽ Petrol ₹500',
    '⚡ Bills ₹1,200',
    '🍔 Lunch ₹250',
  ];

  const getCategoryVisual = (category: string, type: string, isDark: boolean) => {
    const isIncome =
      type === 'income' ||
      category.toLowerCase() === 'income' ||
      category.toLowerCase() === 'salary';

    if (isIncome) {
      return {
        icon: 'income',
        emoji: '💰',
        bg: isDark ? '#062d1f' : '#dcfce7',
        color: isDark ? '#34d399' : theme.success,
        border: isDark ? '#047857' : '#bbf7d0',
        pillBg: isDark ? '#064e3b' : '#dcfce7',
        pillColor: isDark ? '#a7f3d0' : theme.success,
        amountColor: isDark ? '#34d399' : theme.success,
      };
    }

    switch (category.toLowerCase()) {
      case 'bills':
      case 'rent':
      case 'utilities':
      case 'emi':
        return {
          icon: 'bills',
          emoji: '⚡',
          bg: isDark ? '#2a0c04' : '#fff7ed',
          color: isDark ? '#fb923c' : theme.warning,
          border: isDark ? '#7c2d12' : '#fed7aa',
          pillBg: isDark ? '#431407' : '#ffedd5',
          pillColor: isDark ? '#fdba74' : '#c2410c',
          amountColor: isDark ? theme.danger : theme.danger,
        };
      case 'food':
      case 'dining':
      case 'grocery':
        return {
          icon: 'food',
          emoji: '🍽',
          bg: isDark ? '#3b0716' : '#fff1f2',
          color: isDark ? theme.danger : theme.danger,
          border: isDark ? '#881337' : '#fecdd3',
          pillBg: isDark ? '#4c0519' : '#ffe4e6',
          pillColor: isDark ? '#fda4af' : '#be123c',
          amountColor: isDark ? theme.danger : theme.danger,
        };
      case 'transport':
      case 'fuel':
      case 'travel':
      case 'bus':
        return {
          icon: 'transport',
          emoji: '⛽',
          bg: isDark ? '#032035' : '#f0f9ff',
          color: isDark ? '#38bdf8' : theme.accent,
          border: isDark ? '#075985' : '#bae6fd',
          pillBg: isDark ? '#082f49' : '#e0f2fe',
          pillColor: isDark ? '#7dd3fc' : '#0369a1',
          amountColor: isDark ? theme.danger : theme.danger,
        };
      case 'shopping':
        return {
          icon: 'shopping',
          emoji: '🛍',
          bg: isDark ? '#24043e' : '#faf5ff',
          color: isDark ? '#c084fc' : theme.primary,
          border: isDark ? '#581c87' : '#e9d5ff',
          pillBg: isDark ? '#3b0764' : '#f3e8ff',
          pillColor: isDark ? '#d8b4fe' : '#7e22ce',
          amountColor: isDark ? theme.danger : theme.danger,
        };
      case 'invest':
      case 'stocks':
      case 'trading':
        return {
          icon: 'invest',
          emoji: '📈',
          bg: isDark ? '#110e38' : '#eef2ff',
          color: isDark ? '#818cf8' : theme.primary,
          border: isDark ? '#312e81' : '#c7d2fe',
          pillBg: isDark ? '#1e1b4b' : '#e0e7ff',
          pillColor: isDark ? '#a5b4fc' : '#3730a3',
          amountColor: isDark ? '#a5b4fc' : theme.primary,
        };
      default:
        return {
          icon: 'general',
          emoji: '🏷',
          bg: isDark ? '#0f172a' : '#f8fafc',
          color: isDark ? '#94a3b8' : '#64748b',
          border: isDark ? '#334155' : '#e2e8f0',
          pillBg: isDark ? '#1e293b' : '#f1f5f9',
          pillColor: isDark ? '#cbd5e1' : '#475569',
          amountColor: isDark ? theme.danger : theme.danger,
        };
    }
  };

  // Top action handlers
  const [pdfBusy, setPdfBusy] = useState(false);
  // A real PDF statement for the month shown: totals, categories against budget, every entry.
  const handlePrintPdfStatement = async () => {
    if (pdfBusy) return;
    setPdfBusy(true);
    try {
      await shareMonthReport({
        monthYear: currentMonth,
        currency: state.currency,
        transactions: state.transactions,
        budgets: state.budgets,
      });
    } catch {
      Alert.alert('Could not make the PDF', 'Try again, or use Export CSV instead.');
    } finally {
      setPdfBusy(false);
    }
  };

  const handleExportCsv = async () => {
    const header = 'Date,Description,Category,Payment Method,Type,Amount,Notes\n';
    const rows = transactionsToDisplay
      .map(
        t =>
          `"${t.date}","${t.title.replace(/"/g, '""')}","${t.category}","${
            t.paymentMethod
          }","${t.type}","${t.amount}","${(t.notes || '').replace(/"/g, '""')}"`
      )
      .join('\n');
    const csvContent = header + rows;
    try {
      await Share.share({
        message: csvContent,
        title: `Hisab_Transactions_${currentMonth}.csv`,
      });
    } catch {
      // ignore
    }
  };
  return (
    <View style={styles.screenContainer}>
      {pendingBackupCount > 0 ? (
        <TouchableOpacity
          onPress={onBackUpNow}
          activeOpacity={0.8}
          style={[styles.backupBanner, { backgroundColor: theme.warningSoft, borderColor: theme.warning }]}
          accessibilityRole="button"
          accessibilityLabel={`${pendingBackupCount} records not backed up yet. Back up now`}
        >
          <Text style={[styles.backupBannerText, { color: theme.text }]} numberOfLines={2}>
            ⚠ {pendingBackupCount} {pendingBackupCount === 1 ? 'record is' : 'records are'} not backed up yet
          </Text>
          <Text style={[styles.backupBannerAction, { color: theme.primary }]}>Back up now</Text>
        </TouchableOpacity>
      ) : null}

      {/* 1. WELLTH BALANCE CARD: the month at a glance */}
      <View style={[styles.wHero, { backgroundColor: theme.hero, borderColor: theme.heroBorder }]}>
        {/* soft decorative circles, like a bank card */}
        <View pointerEvents="none" style={[styles.wOrb, { width: 220, height: 220, top: -90, right: -70, backgroundColor: theme.primary, opacity: 0.35 }]} />
        <View pointerEvents="none" style={[styles.wOrb, { width: 140, height: 140, top: 40, right: -60, backgroundColor: '#ffffff', opacity: 0.05 }]} />
        <View style={styles.wHeroTop}>
          <View style={styles.wBrandRow}>
            <View style={styles.wBrandDot} />
            <Text style={styles.wBrandText}>WELLTH · MONEY</Text>
          </View>
          <View style={styles.wMonthPill}>
            <TouchableOpacity onPress={() => shiftMonth(-1)} hitSlop={10} accessibilityLabel="Previous month">
              <AppIcon name="chevron-left" size={14} color="#ffffff" />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setMonth?.(localDateISO().slice(0, 7))} accessibilityLabel="Go to this month">
              <Text style={styles.wMonthText}>{formatMonthLabel(currentMonth)}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => shiftMonth(1)} hitSlop={10} accessibilityLabel="Next month">
              <AppIcon name="chevron-right" size={14} color="#ffffff" />
            </TouchableOpacity>
          </View>
        </View>

        <Text style={styles.wLabel}>Available this month</Text>
        <Text
          style={[styles.wAmount, moneyAvailableThisCycle < 0 && { color: '#FFB4B6' }]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {money(moneyAvailableThisCycle, state.currency)}
        </Text>
        <Text style={styles.wSub} numberOfLines={1}>
          Carried in {money(previousMonthCarryover, state.currency)} · Bank {money(exactCurrentBalance, state.currency)}
        </Text>
        {cardDuesTotal > 0 ? (
          <TouchableOpacity onPress={() => onOpenTab?.('loans')} activeOpacity={0.8} style={styles.wDues}>
            <AppIcon name="trading" size={12} color="#FDA4AF" />
            <Text style={styles.wDuesText}>Card dues {money(cardDuesTotal, state.currency)} · pay later ›</Text>
          </TouchableOpacity>
        ) : null}

        <View style={styles.wStats}>
          {([
            { label: 'Income', value: monthIncome, icon: 'arrow-up', tint: '#6EE7B7', onPress: () => (onOpenTab ? onOpenTab('salary') : onSelectCategory?.('Income')) },
            { label: 'Spent', value: monthTotalExpenses, icon: 'arrow-down', tint: '#FDA4AF', onPress: () => (onSelectCategory ? onSelectCategory('all') : onOpenTab?.('hisab')) },
            { label: 'Invested', value: monthInvested, icon: 'invest', tint: '#A5B4FC', onPress: () => onOpenTab?.('invest') },
          ] as { label: string; value: number; icon: IconName; tint: string; onPress: () => void }[]).map(stat => (
            <TouchableOpacity key={stat.label} style={styles.wStat} onPress={stat.onPress} activeOpacity={0.75}>
              <View style={[styles.wStatIcon, { backgroundColor: 'rgba(255,255,255,0.12)' }]}>
                <AppIcon name={stat.icon} size={13} color={stat.tint} />
              </View>
              <Text style={styles.wStatLabel}>{stat.label}</Text>
              <Text style={styles.wStatValue} numberOfLines={1} adjustsFontSizeToFit>
                {money(stat.value, state.currency)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {(() => {
          const budget = Object.values(state.budgets || {}).reduce((sum, v) => sum + (Number(v) || 0), 0);
          if (!(budget > 0)) return null;
          const used = monthDailyExpenses / budget;
          const over = used > 1;
          return (
            <TouchableOpacity style={styles.wBudget} onPress={() => onOpenTab?.('budgets')} activeOpacity={0.8}>
              <View style={styles.wBudgetRow}>
                <Text style={styles.wBudgetLabel}>Monthly budget</Text>
                <Text style={[styles.wBudgetValue, over && { color: '#FFB4B6' }]}>
                  {money(monthDailyExpenses, state.currency)} of {money(budget, state.currency)}
                </Text>
              </View>
              <View style={styles.wBudgetTrack}>
                <View
                  style={[
                    styles.wBudgetFill,
                    { width: `${Math.min(100, Math.round(used * 100))}%`, backgroundColor: over ? '#FF8A8E' : used > 0.8 ? '#F5B544' : '#6EE7B7' },
                  ]}
                />
              </View>
            </TouchableOpacity>
          );
        })()}
      </View>

      {/* 2. SHORTCUTS */}
      <View style={[styles.wActions, { backgroundColor: theme.surface, borderColor: theme.borderSoft }]}>
        {([
          { label: 'Scan & pay', icon: 'scan', onPress: () => setPhonePeModalOpen(true), strong: true },
          { label: 'Add entry', icon: 'plus', onPress: () => onAddTransaction?.() },
          { label: pdfBusy ? 'Making…' : 'Statement', icon: 'document', onPress: handlePrintPdfStatement },
          { label: 'Export', icon: 'share', onPress: handleExportCsv },
          { label: 'Udhar', icon: 'debts', onPress: () => onOpenTab?.('debts') },
          { label: 'Merchants', icon: 'building', onPress: () => setActiveReportModal('merchant') },
          { label: 'Yearly', icon: 'calendar', onPress: () => setActiveReportModal('yearly') },
          { label: 'Import', icon: 'circle-arrow-down', onPress: () => setActiveReportModal('bank_csv') },
        ] as { label: string; icon: IconName; onPress: () => void; strong?: boolean }[]).map(action => (
          <TouchableOpacity key={action.label} style={styles.wAction} onPress={action.onPress} activeOpacity={0.75} accessibilityRole="button" accessibilityLabel={action.label}>
            <View style={[styles.wActionIcon, { backgroundColor: action.strong ? theme.primary : theme.primarySoft }]}>
              <AppIcon name={action.icon} size={20} color={action.strong ? theme.primaryText : theme.primary} />
            </View>
            <Text style={[styles.wActionText, { color: theme.text }]} numberOfLines={1}>
              {action.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* 3. Today across both apps */}
      <WellthTodayCard mode="hisab" style={{ marginBottom: 0 }} />

      {/* 2. ✨ AI SMART QUICK ENTRY CARD */}
      <View
        style={[
          styles.aiCardContainer,
          {
            backgroundColor: theme.surface,
            borderColor: theme.primarySoft,
          },
        ]}
      >
        <View style={styles.aiCardHeaderRow}>
          <View style={styles.aiHeaderLeft}>
            <View
              style={[
                styles.aiSparkleBadge,
                {
                  backgroundColor: theme.primarySoft,
                  borderColor: theme.primarySoft,
                },
              ]}
            >
              <AppIcon name="spark" size={16} color={theme.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.aiHeaderTitle,
                  { color: theme.primary },
                ]}
              >
                Quick add
              </Text>
              <Text style={[styles.aiHeaderSubtitle, { color: theme.subtle }]}>
                Type or say it — amount and category are picked up
              </Text>
            </View>
          </View>
        </View>

        <View
          style={[
            styles.aiInputWrapper,
            {
              backgroundColor: theme.surface,
              borderColor: theme.borderSoft || theme.border,
            },
          ]}
        >
          <TextInput
            style={[styles.aiTextInput, { color: theme.text }]}
            placeholder="e.g. 350 groceries, 500 petrol..."
            placeholderTextColor={theme.subtle}
            value={quickText}
            onChangeText={setQuickText}
            onSubmitEditing={handleSave}
            returnKeyType="done"
          />
          <View style={styles.aiInputActions}>
            <TouchableOpacity
              onPress={isRecording ? stopRecording : startRecording}
              disabled={isTranscribing}
              style={[
                styles.aiMicButton,
                isRecording && styles.aiMicButtonActive,
              ]}
              activeOpacity={0.7}
            >
              {isTranscribing ? (
                <ActivityIndicator size="small" color={theme.primary} />
              ) : (
                <AppIcon
                  name="voice"
                  size={16}
                  color={isRecording ? '#ffffff' : theme.primary}
                />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleSave}
              style={[styles.aiSaveButton, { backgroundColor: theme.primary }]}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              activeOpacity={0.8}
              disabled={quickText.trim().length === 0}
            >
              <Text style={styles.aiSaveButtonText}>+ Add</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Quick Suggestion Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.aiSuggestionsRow}
          keyboardShouldPersistTaps="always"
        >
          {quickSuggestions.map((suggestion, sIdx) => (
            <TouchableOpacity
              key={sIdx}
              onPress={() => setQuickText(suggestion.replace(/^[^\s]+\s/, ''))}
              style={[
                styles.aiSuggestionChip,
                {
                  backgroundColor: theme.primarySoft,
                  borderColor: theme.primarySoft,
                },
              ]}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.aiSuggestionText,
                  { color: theme.primary },
                ]}
              >
                {suggestion}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* 4. MONTHLY CASH FLOW BREAKDOWN (BAR CHART) */}
      <CashFlowCard theme={theme} currentMonth={currentMonth} cashFlowChartScale={cashFlowChartScale} onOpenTab={onOpenTab} onSelectCategory={onSelectCategory} monthIncome={monthIncome} monthDailyExpenses={monthDailyExpenses} monthInvested={monthInvested} monthEmisPaid={monthEmisPaid} />

      {/* Day-by-day activity for the month */}
      {/* Below the fold: drawn a frame after the page opens, so it never delays opening Home. */}
      <Deferred minHeight={280}>
        <DailyActivityChart transactions={monthTxs} month={currentMonth} currency={state.currency} onOpenDay={onSelectDay} />
      </Deferred>

      {/* 5. EXPENSES BY CATEGORY */}
      <View
        style={[
          styles.sectionCard,
          {
            backgroundColor: theme.surface,
            borderColor: theme.borderSoft || theme.border,
          },
        ]}
      >
        <View style={styles.cardHeaderRow}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>
            Expenses by Category
          </Text>
          <Text style={[styles.cardHeaderSub, { color: theme.subtle }]}>
            {categoryData.length} categories
          </Text>
        </View>

        {/* Visual Multi-Segment Donut Stage */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => onSelectCategory ? onSelectCategory('all') : onOpenTab?.('hisab')}
          style={styles.donutStageWrapper}
        >
          <Deferred minHeight={DONUT_SIZE}>
          <SpendDonut
            segments={categoryData.map(item => ({
              key: item.category,
              value: item.amount,
              color: getCategoryVisual(item.category, 'expense', !!theme.dark).color,
            }))}
            trackColor={theme.borderSoft}
            centerTop={money(monthDailyExpenses, state.currency)}
            centerBottom="Total spent"
            textColor={theme.text}
            subtleColor={theme.subtle}
          />
          </Deferred>
        </TouchableOpacity>

        {/* Category Legend & Values */}
        {categoryData.length === 0 ? (
          <View style={{ paddingVertical: 20, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: theme.subtle, fontSize: 13, fontWeight: '600' }}>
              No expenses recorded for {currentMonth}
            </Text>
          </View>
        ) : (
          <View style={styles.categoryLegendGrid}>
            {categoryData.map((item, idx) => {
              const visual = getCategoryVisual(item.category, 'expense', !!theme.dark);
              return (
                <TouchableOpacity
                  key={idx}
                  activeOpacity={0.7}
                  onPress={() => onSelectCategory ? onSelectCategory(item.category) : onOpenTab?.('hisab')}
                  style={[
                    styles.categoryLegendRow,
                    {
                      backgroundColor: theme.surface,
                      borderColor: theme.borderSoft,
                    },
                  ]}
                >
                  <View style={styles.legendLeftCol}>
                    <View
                      style={[
                        styles.legendAvatarCircle,
                        {
                          backgroundColor: visual.bg,
                          borderColor: visual.border,
                        },
                      ]}
                    >
                      <Text style={styles.legendAvatarEmoji}>
                        {visual.emoji}
                      </Text>
                    </View>
                    <View style={styles.legendCategoryInfo}>
                      <View style={styles.legendCategoryHeader}>
                        <Text
                          style={[styles.legendCategoryName, { color: theme.text }]}
                          numberOfLines={1}
                        >
                          {item.category}
                        </Text>
                        <View
                          style={[
                            styles.legendPercentBadge,
                            {
                              backgroundColor: visual.pillBg,
                              borderColor: visual.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.legendPercentText,
                              { color: visual.pillColor },
                            ]}
                          >
                            {item.percentage}%
                          </Text>
                        </View>
                      </View>
                      <View
                        style={[
                          styles.miniCategoryTrack,
                          {
                            backgroundColor: theme.surfaceAlt,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.miniCategoryFill,
                            {
                              width: `${Math.max(item.percentage, 5)}%`,
                              backgroundColor: visual.color,
                            },
                          ]}
                        />
                      </View>
                    </View>
                  </View>
                  <View style={styles.legendRightCol}>
                    <Text
                      style={[styles.legendCategoryAmount, { color: theme.text }]}
                    >
                      {money(item.amount, state.currency)}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </View>

      {/* 6. RECENT TRANSACTIONS */}
      <RecentTransactions theme={theme} transactionsToDisplay={transactionsToDisplay} onOpenTab={onOpenTab} getCategoryVisual={getCategoryVisual} onSelectCategory={onSelectCategory} state={state} editTransaction={editTransaction} removeTransaction={removeTransaction} />

      {/* MODAL: MERCHANT REPORT */}
      <MerchantReportModal activeReportModal={activeReportModal} setActiveReportModal={setActiveReportModal} sheetBottomPadding={sheetBottomPadding} theme={theme} transactionsToDisplay={transactionsToDisplay} state={state} />

      {/* MODAL: YEARLY REPORT */}
      <YearlyReportModal activeReportModal={activeReportModal} setActiveReportModal={setActiveReportModal} sheetBottomPadding={sheetBottomPadding} theme={theme} state={state} momTrendData={momTrendData} />

      {/* MODAL: IMPORT BANK CSV */}
      <ImportCsvModal activeReportModal={activeReportModal} setActiveReportModal={setActiveReportModal} sheetBottomPadding={sheetBottomPadding} theme={theme} />
    </View>
  );
});
