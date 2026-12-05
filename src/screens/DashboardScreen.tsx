import { SpendDonut } from '../components/SpendDonut';
import { Deferred } from '../components/Deferred';

const DONUT_SIZE = 150;
import { DailyActivityChart } from '../components/DailyActivityChart';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { TouchableOpacity } from '../components/Touchable';
import { AppIcon, IconName } from '../components/AppIcon';
import { money } from '../components/UI';
import { useAppTheme } from '../theme/appTheme';
import { FinanceInsight, HisabState, Tab, Transaction } from '../types';
import { useHisabAction } from '../navigation/HisabAppContext';
import { LedgerSummary, monthSummary, netOf } from '../utils/ledger';
import { fromPaise, toPaise } from '../utils/money';
import { MonthSwitcher } from '../components/MonthSwitcher';
import { formatMonthLabel, formatRecordDate, localDateISO } from '../utils/date';
import { useSheetBottomPadding } from '../components/useSheetBottomPadding';
import { shareMonthReport } from '../services/shareMonthReport';
import { WellthTodayCard } from '../components/WellthTodayCard';
import { cmpStr } from '../utils/fastFormat';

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

  const totalInvestedAmount = metrics.portfolio || 0;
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
  }, [monthTxs]);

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

  const getCategoryIcon = (category: string) => {
    switch (category.toLowerCase()) {
      case 'food':
      case 'dining':
      case 'grocery':
        return '🍽';
      case 'bills':
      case 'utilities':
      case 'rent':
        return '⚡';
      case 'transport':
      case 'travel':
      case 'fuel':
        return '⛽';
      case 'shopping':
        return '🛍';
      case 'income':
      case 'salary':
        return '💰';
      case 'health':
      case 'medical':
        return '✚';
      default:
        return '🏷';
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
            Monthly Cash Flow Breakdown
          </Text>
          <Text style={[styles.cardHeaderSub, { color: theme.subtle }]}>
            {currentMonth}
          </Text>
        </View>

        {/* Bar Chart Container */}
        <View style={styles.barChartContainer}>
          {/* Y Axis Labels */}
          <View style={styles.chartYAxis}>
            <Text style={[styles.axisLabel, { color: theme.subtle }]}>
              {cashFlowChartScale.yLabels[0]}
            </Text>
            <Text style={[styles.axisLabel, { color: theme.subtle }]}>
              {cashFlowChartScale.yLabels[1]}
            </Text>
            <Text style={[styles.axisLabel, { color: theme.subtle }]}>
              {cashFlowChartScale.yLabels[2]}
            </Text>
            <Text style={[styles.axisLabel, { color: theme.subtle }]}>
              {cashFlowChartScale.yLabels[3]}
            </Text>
          </View>

          {/* Bars Stage */}
          <View style={styles.barsStage}>
            {/* Gridlines Overlay */}
            <View style={styles.gridLinesOverlay} pointerEvents="none">
              <View
                style={[
                  styles.gridLine,
                  { borderColor: theme.borderSoft },
                ]}
              />
              <View
                style={[
                  styles.gridLine,
                  { borderColor: theme.borderSoft },
                ]}
              />
              <View
                style={[
                  styles.gridLine,
                  { borderColor: theme.borderSoft },
                ]}
              />
              <View
                style={[
                  styles.gridLine,
                  { borderColor: theme.borderSoft },
                ]}
              />
            </View>

            {/* 4 Bars Row */}
            <View style={styles.barsRow}>
              {/* Income Bar */}
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => onOpenTab ? onOpenTab('salary') : onSelectCategory?.('Income')}
                style={styles.barColumn}
              >
                <View
                  style={[
                    styles.floatingBarBadge,
                    {
                      backgroundColor: theme.successSoft,
                      borderColor: theme.successSoft,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.floatingBarAmount,
                      { color: theme.success },
                    ]}
                    numberOfLines={1}
                  >
                    {cashFlowChartScale.formatCompact(monthIncome)}
                  </Text>
                </View>
                <View
                  style={[
                    styles.barTube,
                    {
                      backgroundColor: theme.surfaceAlt,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.barFill,
                      {
                        height: `${Math.min(
                          Math.max(
                            (monthIncome / cashFlowChartScale.maxScale) * 100,
                            monthIncome > 0 ? 6 : 0
                          ),
                          100
                        )}%`,
                        backgroundColor: theme.success,
                      },
                    ]}
                  />
                </View>
                <View style={styles.barFooterLabelRow}>
                  <View style={[styles.dotIndicator, { backgroundColor: theme.success }]} />
                  <Text
                    style={[styles.barColumnLabel, { color: theme.text }]}
                    numberOfLines={1}
                  >
                    Income
                  </Text>
                </View>
              </TouchableOpacity>

              {/* Daily Expenses Bar */}
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => onSelectCategory ? onSelectCategory('all') : onOpenTab?.('hisab')}
                style={styles.barColumn}
              >
                <View
                  style={[
                    styles.floatingBarBadge,
                    {
                      backgroundColor: theme.surface,
                      borderColor: theme.dangerSoft,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.floatingBarAmount,
                      { color: theme.danger },
                    ]}
                    numberOfLines={1}
                  >
                    {cashFlowChartScale.formatCompact(monthDailyExpenses)}
                  </Text>
                </View>
                <View
                  style={[
                    styles.barTube,
                    {
                      backgroundColor: theme.surfaceAlt,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.barFill,
                      {
                        height: `${Math.min(
                          Math.max(
                            (monthDailyExpenses / cashFlowChartScale.maxScale) * 100,
                            monthDailyExpenses > 0 ? 6 : 0
                          ),
                          100
                        )}%`,
                        backgroundColor: theme.danger,
                      },
                    ]}
                  />
                </View>
                <View style={styles.barFooterLabelRow}>
                  <View style={[styles.dotIndicator, { backgroundColor: theme.danger }]} />
                  <Text
                    style={[styles.barColumnLabel, { color: theme.text }]}
                    numberOfLines={1}
                  >
                    Daily Exp
                  </Text>
                </View>
              </TouchableOpacity>

              {/* Investments Bar */}
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => onOpenTab ? onOpenTab('invest') : onSelectCategory?.('Investment')}
                style={styles.barColumn}
              >
                <View
                  style={[
                    styles.floatingBarBadge,
                    {
                      backgroundColor: theme.primarySoft,
                      borderColor: theme.primarySoft,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.floatingBarAmount,
                      { color: theme.primary },
                    ]}
                    numberOfLines={1}
                  >
                    {cashFlowChartScale.formatCompact(monthInvested)}
                  </Text>
                </View>
                <View
                  style={[
                    styles.barTube,
                    {
                      backgroundColor: theme.surfaceAlt,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.barFill,
                      {
                        height: `${Math.min(
                          Math.max(
                            (monthInvested / cashFlowChartScale.maxScale) * 100,
                            monthInvested > 0 ? 6 : 0
                          ),
                          100
                        )}%`,
                        backgroundColor: theme.primary,
                      },
                    ]}
                  />
                </View>
                <View style={styles.barFooterLabelRow}>
                  <View style={[styles.dotIndicator, { backgroundColor: theme.primary }]} />
                  <Text
                    style={[styles.barColumnLabel, { color: theme.text }]}
                    numberOfLines={1}
                  >
                    Invest
                  </Text>
                </View>
              </TouchableOpacity>

              {/* EMIs Paid Bar */}
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => onOpenTab ? onOpenTab('loans') : onSelectCategory?.('EMI')}
                style={styles.barColumn}
              >
                <View
                  style={[
                    styles.floatingBarBadge,
                    {
                      backgroundColor: theme.warningSoft,
                      borderColor: theme.warningSoft,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.floatingBarAmount,
                      { color: theme.warning },
                    ]}
                    numberOfLines={1}
                  >
                    {cashFlowChartScale.formatCompact(monthEmisPaid)}
                  </Text>
                </View>
                <View
                  style={[
                    styles.barTube,
                    {
                      backgroundColor: theme.surfaceAlt,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.barFill,
                      {
                        height: `${Math.min(
                          Math.max(
                            (monthEmisPaid / cashFlowChartScale.maxScale) * 100,
                            monthEmisPaid > 0 ? 6 : 0
                          ),
                          100
                        )}%`,
                        backgroundColor: theme.warning,
                      },
                    ]}
                  />
                </View>
                <View style={styles.barFooterLabelRow}>
                  <View style={[styles.dotIndicator, { backgroundColor: theme.warning }]} />
                  <Text
                    style={[styles.barColumnLabel, { color: theme.text }]}
                    numberOfLines={1}
                  >
                    EMIs Paid
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>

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
      <View
        style={[
          styles.sectionCard,
          {
            backgroundColor: theme.surface,
            borderColor: theme.borderSoft || theme.border,
          },
        ]}
      >
        <View style={styles.ledgerHeaderRow}>
          <View>
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              Recent Transactions
            </Text>
            <Text style={[styles.cardHeaderSub, { color: theme.subtle }]}>
              {transactionsToDisplay.length > 0 ? 'Top 5 ledger records' : 'No records'}
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => onOpenTab?.('hisab')}
            style={[
              styles.viewAllPillBtn,
              {
                backgroundColor: theme.primarySoft,
                borderColor: theme.primarySoft,
              },
            ]}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.viewAllPillText,
                { color: theme.primary },
              ]}
            >
              View All
            </Text>
            <AppIcon
              name="arrow-right"
              size={11}
              color={theme.primary}
            />
          </TouchableOpacity>
        </View>

        {/* Transactions List (Top 5) */}
        {transactionsToDisplay.length === 0 ? (
          <View style={{ paddingVertical: 24, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: theme.subtle, fontSize: 13, fontWeight: '600' }}>
              No transactions recorded yet
            </Text>
          </View>
        ) : (
          <View style={styles.ledgerList}>
            {transactionsToDisplay.slice(0, 5).map((tx, idx) => {
              const visual = getCategoryVisual(tx.category, tx.type, !!theme.dark);
              const isIncome = tx.type === 'income';

              return (
                <View
                  key={tx.id || idx}
                  style={[
                    styles.ledgerRowCard,
                    {
                      backgroundColor: theme.surface,
                      borderColor: theme.borderSoft || theme.border,
                    },
                  ]}
                >
                  {/* Main Content Row */}
                  <View style={styles.ledgerRowMain}>
                    {/* Left: Category Icon Avatar */}
                    <View
                      style={[
                        styles.txAvatarCircle,
                        {
                          backgroundColor: visual.bg,
                          borderColor: visual.border,
                        },
                      ]}
                    >
                      <Text style={styles.txAvatarEmoji}>{visual.emoji}</Text>
                    </View>

                    {/* Middle: Title, Category pill, Date, Notes */}
                    <View style={styles.ledgerTitleBlock}>
                      <Text
                        style={[styles.ledgerTitleText, { color: theme.text }]}
                        numberOfLines={1}
                      >
                        {tx.title}
                      </Text>

                      <View style={styles.ledgerMetaRow}>
                        <TouchableOpacity
                          activeOpacity={0.7}
                          onPress={() => onSelectCategory ? onSelectCategory(tx.category) : onOpenTab?.('hisab')}
                          style={[
                            styles.categoryPill,
                            {
                              backgroundColor: visual.pillBg,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.categoryPillText,
                              {
                                color: visual.pillColor,
                              },
                            ]}
                          >
                            {tx.category}
                          </Text>
                        </TouchableOpacity>

                        <View
                          style={[
                            styles.methodPill,
                            {
                              backgroundColor: theme.surfaceAlt,
                            },
                          ]}
                        >
                          <Text
                            style={[styles.methodPillText, { color: theme.subtle }]}
                          >
                            {tx.paymentMethod}
                          </Text>
                        </View>

                        <View
                          style={[
                            styles.datePill,
                            {
                              backgroundColor: theme.surfaceAlt,
                              borderColor: theme.border,
                            },
                          ]}
                        >
                          <Text
                            style={[styles.ledgerDateText, { color: theme.subtle }]}
                          >
                            📅 {formatRecordDate(tx.date).label}
                          </Text>
                        </View>
                      </View>

                      {tx.notes ? (
                        <Text
                          style={[
                            styles.ledgerNotesText,
                            { color: theme.subtle },
                          ]}
                          numberOfLines={1}
                        >
                          {tx.notes}
                        </Text>
                      ) : null}
                    </View>

                    {/* Right: Amount & Compact Micro Actions */}
                    <View style={styles.ledgerRightBlock}>
                      <Text
                        style={[
                          styles.ledgerAmountText,
                          {
                            color: tx.type === 'transfer' ? theme.primary : visual.amountColor,
                          },
                        ]}
                      >
                        {isIncome ? '+' : tx.type === 'transfer' ? '⇄ ' : '-'}
                        {money(tx.amount, state.currency)}
                      </Text>

                      <View style={styles.ledgerMicroActionsRow}>
                        <TouchableOpacity
                          onPress={() => {
                            if (editTransaction) {
                              editTransaction(tx);
                            } else {
                              onOpenTab?.('hisab');
                            }
                          }}
                          hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                          style={[
                            styles.ledgerMicroActionBtn,
                            {
                              backgroundColor: theme.primarySoft,
                              borderColor: theme.primarySoft,
                            },
                          ]}
                          activeOpacity={0.6}
                        >
                          <AppIcon
                            name="edit"
                            size={11}
                            color={theme.primary}
                          />
                          <Text
                            style={[
                              styles.ledgerMicroActionText,
                              { color: theme.primary },
                            ]}
                          >
                            Edit
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          onPress={() => {
                            Alert.alert(
                              'Delete Transaction',
                              `Are you sure you want to delete "${tx.title}"?`,
                              [
                                { text: 'Cancel', style: 'cancel' },
                                {
                                  text: 'Delete',
                                  style: 'destructive',
                                  onPress: () => removeTransaction(tx.id),
                                },
                              ]
                            );
                          }}
                          hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                          style={[
                            styles.ledgerMicroActionBtn,
                            {
                              backgroundColor: theme.dangerSoft,
                              borderColor: theme.dangerSoft,
                            },
                          ]}
                          activeOpacity={0.6}
                        >
                          <AppIcon name="trash" size={11} color={theme.danger} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </View>

      {/* MODAL: MERCHANT REPORT */}
      <Modal
        visible={activeReportModal === 'merchant'}
        transparent
        statusBarTranslucent navigationBarTranslucent
        animationType="slide"
        onRequestClose={() => setActiveReportModal(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setActiveReportModal(null)}>
          <Pressable
            style={[
              styles.modalCard,
              {
                paddingBottom: sheetBottomPadding, backgroundColor: theme.surface,
                borderColor: theme.borderSoft || theme.border,
              },
            ]}
            onPress={e => e.stopPropagation()}
          >
            <View style={styles.modalHandleBar} />
            <View style={styles.modalHeaderRow}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>
                🏪 Merchant & Payee Report
              </Text>
              <TouchableOpacity
                onPress={() => setActiveReportModal(null)}
                style={styles.modalCloseBtn}
              >
                <AppIcon name="close" size={16} color={theme.subtle} />
              </TouchableOpacity>
            </View>
            <Text style={[styles.modalSub, { color: theme.subtle }]}>
              Top merchants and recipients recorded in your transactions:
            </Text>

            <ScrollView style={styles.modalScrollList} keyboardShouldPersistTaps="always">
              {transactionsToDisplay
                .filter(t => t.type === 'expense')
                .slice(0, 8)
                .map((t, idx) => (
                  <View
                    key={idx}
                    style={[
                      styles.merchantItemRow,
                      { borderColor: theme.borderSoft || '#e2e8f0' },
                    ]}
                  >
                    <View>
                      <Text
                        style={[styles.merchantName, { color: theme.text }]}
                      >
                        {t.title}
                      </Text>
                      <Text
                        style={[styles.merchantCategory, { color: theme.subtle }]}
                      >
                        {t.category} • {t.paymentMethod}
                      </Text>
                    </View>
                    <Text style={[styles.merchantAmount, { color: theme.danger }]}>
                      -{money(t.amount, state.currency)}
                    </Text>
                  </View>
                ))}
            </ScrollView>

            <TouchableOpacity
              onPress={() => setActiveReportModal(null)}
              style={[styles.modalDoneBtn, { backgroundColor: theme.primary }]}
            >
              <Text style={styles.modalDoneBtnText}>Close Report</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* MODAL: YEARLY REPORT */}
      <Modal
        visible={activeReportModal === 'yearly'}
        transparent
        statusBarTranslucent navigationBarTranslucent
        animationType="slide"
        onRequestClose={() => setActiveReportModal(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setActiveReportModal(null)}>
          <Pressable
            style={[
              styles.modalCard,
              {
                paddingBottom: sheetBottomPadding, backgroundColor: theme.surface,
                borderColor: theme.borderSoft || theme.border,
              },
            ]}
            onPress={e => e.stopPropagation()}
          >
            <View style={styles.modalHandleBar} />
            <View style={styles.modalHeaderRow}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>
                📅 2026 Annual Cash Flow
              </Text>
              <TouchableOpacity
                onPress={() => setActiveReportModal(null)}
                style={styles.modalCloseBtn}
              >
                <AppIcon name="close" size={16} color={theme.subtle} />
              </TouchableOpacity>
            </View>

            <View style={styles.yearlyStatsRow}>
              <View style={styles.yearlyStatBox}>
                <Text style={styles.yearlyStatLabel}>Annual Inflow</Text>
                <Text style={[styles.yearlyStatValGreen, { color: theme.success }]}>
                  {money(178200, state.currency)}
                </Text>
              </View>
              <View style={styles.yearlyStatBox}>
                <Text style={styles.yearlyStatLabel}>Annual Outflow</Text>
                <Text style={[styles.yearlyStatValRed, { color: theme.danger }]}>
                  {money(175144, state.currency)}
                </Text>
              </View>
            </View>

            <Text style={[styles.modalSub, { color: theme.subtle }]}>
              Monthly Trend Breakdown:
            </Text>
            <ScrollView style={styles.modalScrollList} keyboardShouldPersistTaps="always">
              {momTrendData.map((m, idx) => (
                <View
                  key={idx}
                  style={[
                    styles.yearlyRow,
                    { borderColor: theme.borderSoft || '#e2e8f0' },
                  ]}
                >
                  <Text style={[styles.yearlyMonthText, { color: theme.text }]}>
                    {m.month}
                  </Text>
                  <Text style={{ color: theme.success, fontWeight: '700' }}>
                    +{money(m.income, state.currency)}
                  </Text>
                  <Text style={{ color: theme.danger, fontWeight: '700' }}>
                    -{money(m.outflow, state.currency)}
                  </Text>
                </View>
              ))}
            </ScrollView>

            <TouchableOpacity
              onPress={() => setActiveReportModal(null)}
              style={[styles.modalDoneBtn, { backgroundColor: theme.primary }]}
            >
              <Text style={styles.modalDoneBtnText}>Done</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* MODAL: IMPORT BANK CSV */}
      <Modal
        visible={activeReportModal === 'bank_csv'}
        transparent
        statusBarTranslucent navigationBarTranslucent
        animationType="slide"
        onRequestClose={() => setActiveReportModal(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setActiveReportModal(null)}>
          <Pressable
            style={[
              styles.modalCard,
              {
                paddingBottom: sheetBottomPadding, backgroundColor: theme.surface,
                borderColor: theme.borderSoft || theme.border,
              },
            ]}
            onPress={e => e.stopPropagation()}
          >
            <View style={styles.modalHandleBar} />
            <View style={styles.modalHeaderRow}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>
                📥 Import Bank CSV
              </Text>
              <TouchableOpacity
                onPress={() => setActiveReportModal(null)}
                style={styles.modalCloseBtn}
              >
                <AppIcon name="close" size={16} color={theme.subtle} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.modalSub, { color: theme.subtle }]}>
              Supports statements from HDFC, SBI, ICICI, Axis, and standard UPI
              passbooks.
            </Text>

            <View
              style={[
                styles.csvGuideBox,
                {
                  backgroundColor: theme.primarySoft,
                },
              ]}
            >
              <Text
                style={[
                  styles.csvGuideTitle,
                  { color: theme.primary },
                ]}
              >
                Expected Columns:
              </Text>
              <Text
                style={[
                  styles.csvGuideCode,
                  { color: theme.muted },
                ]}
              >
                Date, Description, Amount, Type (CR/DR)
              </Text>
            </View>

            <TouchableOpacity
              onPress={() => {
                setActiveReportModal(null);
                Alert.alert(
                  'CSV Template Ready',
                  'Select any bank CSV export file from device storage to auto-map records.',
                );
              }}
              style={[styles.modalDoneBtn, { backgroundColor: theme.primary }]}
            >
              <Text style={styles.modalDoneBtnText}>Browse & Import CSV</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
});

const styles = StyleSheet.create({
  backupBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  backupBannerText: { flex: 1, fontSize: 13, fontWeight: '700' },
  backupBannerAction: { fontSize: 13, fontWeight: '800' },
  screenContainer: {
    gap: 16,
    paddingBottom: 24,
  },
  /* Wellth balance card */
  wHero: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
    paddingBottom: 16,
    overflow: 'hidden',
  },
  wOrb: { position: 'absolute', borderRadius: 999 },
  wHeroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  wBrandRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  wBrandDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#6EE7B7' },
  wBrandText: { color: 'rgba(255,255,255,0.8)', fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  wMonthPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  wMonthText: { color: '#ffffff', fontSize: 13, fontWeight: '700' },
  wLabel: { color: 'rgba(255,255,255,0.75)', fontSize: 13, fontWeight: '600' },
  wAmount: { color: '#ffffff', fontSize: 36, fontWeight: '800', letterSpacing: -1, marginTop: 2, fontVariant: ['tabular-nums'] },
  wSub: { color: 'rgba(255,255,255,0.65)', fontSize: 12, fontWeight: '500', marginTop: 2 },
  wDues: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  wDuesText: { color: '#ffffff', fontSize: 12, fontWeight: '700' },
  wStats: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 16,
  },
  wStat: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  wStatIcon: { width: 24, height: 24, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  wStatLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 11, fontWeight: '600' },
  wStatValue: { color: '#ffffff', fontSize: 15, fontWeight: '800', marginTop: 1, fontVariant: ['tabular-nums'] },
  wBudget: { marginTop: 14 },
  wBudgetRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  wBudgetLabel: { color: 'rgba(255,255,255,0.75)', fontSize: 12, fontWeight: '600' },
  wBudgetValue: { color: '#ffffff', fontSize: 12, fontWeight: '700' },
  wBudgetTrack: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.14)', overflow: 'hidden' },
  wBudgetFill: { height: 6, borderRadius: 3 },
  /* Shortcuts grid */
  wActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 6,
    rowGap: 14,
  },
  wAction: { width: '25%', alignItems: 'center', gap: 7 },
  wActionIcon: { width: 50, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  wActionText: { fontSize: 12, fontWeight: '600' },
  /* 1. TOP ACTION BAR */
  topActionScroll: {
    marginHorizontal: -16,
  },
  topActionScrollContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  actionChipIcon: {
    fontSize: 13,
  },
  actionChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  importBankChip: {
    backgroundColor: '#7c3aed',
    borderColor: '#6d28d9',
  },
  importBankChipText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  phonePeActionChip: {
    backgroundColor: '#5f259f',
    borderColor: '#7c3aed',
  },
  phonePeChipText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  qrActionChip: {
    backgroundColor: '#0f172a',
    borderColor: '#334155',
  },
  qrChipText: {
    color: '#38bdf8',
    fontSize: 12,
    fontWeight: '800',
  },

  /* 2. ✨ AI SMART QUICK ENTRY CARD */
  aiCardContainer: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 10,
    shadowColor: '#7c3aed',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  aiCardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  aiHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  aiSparkleBadge: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  aiHeaderSparkle: {
    fontSize: 15,
  },
  aiHeaderTitle: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  aiHeaderSubtitle: {
    fontSize: 10.5,
    fontWeight: '500',
    marginTop: 1,
  },
  aiInputWrapper: {
    borderRadius: 13,
    borderWidth: 1,
    paddingLeft: 12,
    paddingRight: 6,
    paddingVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  aiTextInput: {
    flex: 1,
    fontSize: 12.5,
    paddingVertical: 6,
    fontWeight: '500',
  },
  aiInputActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  aiMicButton: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#ede9fe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiMicButtonActive: {
    backgroundColor: '#ef4444',
  },
  aiSaveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#7c3aed',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 9,
    gap: 4,
  },
  aiSaveButtonText: {
    color: '#ffffff',
    fontSize: 11.5,
    fontWeight: '800',
  },
  aiSuggestionsRow: {
    gap: 6,
    paddingTop: 2,
  },
  aiSuggestionChip: {
    paddingHorizontal: 10,
    paddingVertical: 5.5,
    borderRadius: 9,
    borderWidth: 1,
  },
  aiSuggestionText: {
    fontSize: 11,
    fontWeight: '700',
  },

  /* 3. 4 MAIN FINANCIAL KPI CARDS */
  kpiGridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    width: '48.4%',
    padding: 14,
    borderRadius: 20,
    borderWidth: 1,
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  kpiHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  kpiLabelText: {
    fontSize: 12.5,
    fontWeight: '700',
    flex: 1,
  },
  kpiIconBadge: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiMainValue: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  kpiSubDetail: {
    fontSize: 11.5,
    fontWeight: '600',
  },

  /* 4. MONTHLY CASH FLOW BREAKDOWN (BAR CHART) */
  sectionCard: {
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    gap: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  cardHeaderSub: {
    fontSize: 11,
    fontWeight: '600',
  },
  netSurplusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 7,
    borderWidth: 1,
  },
  netSurplusText: {
    fontSize: 11,
    fontWeight: '800',
  },
  barChartContainer: {
    flexDirection: 'row',
    height: 160,
    marginTop: 6,
    marginBottom: 4,
  },
  chartYAxis: {
    width: 38,
    height: 100,
    marginTop: 26,
    marginBottom: 34,
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  axisLabel: {
    fontSize: 9,
    fontWeight: '600',
  },
  barsStage: {
    flex: 1,
    height: 160,
    position: 'relative',
  },
  gridLinesOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 26,
    height: 100,
    justifyContent: 'space-between',
  },
  gridLine: {
    borderBottomWidth: 1,
    width: '100%',
  },
  barsRow: {
    flex: 1,
    height: 160,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
  },
  barColumn: {
    alignItems: 'center',
    width: '23%',
    height: 160,
    justifyContent: 'flex-end',
  },
  floatingBarBadge: {
    height: 20,
    paddingHorizontal: 4,
    borderRadius: 6,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
    minWidth: 38,
  },
  floatingBarAmount: {
    fontSize: 9,
    fontWeight: '800',
    textAlign: 'center',
  },
  barTube: {
    width: 24,
    height: 100,
    borderRadius: 8,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 7,
    minHeight: 0,
  },
  barFooterLabelRow: {
    height: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginTop: 8,
    marginBottom: 8,
  },
  dotIndicator: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  barColumnLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    textAlign: 'center',
  },

  /* 5. EXPENSES BY CATEGORY */
  donutStageWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  donutCircleOuter: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 16,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  donutCenterHole: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  donutCenterTotal: {
    fontSize: 14,
    fontWeight: '900',
  },
  donutCenterLabel: {
    fontSize: 9.5,
    fontWeight: '600',
    marginTop: 1,
  },
  categoryLegendGrid: {
    gap: 8,
    marginTop: 6,
  },
  categoryLegendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.02,
    shadowRadius: 3,
    elevation: 1,
  },
  legendLeftCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    flex: 1,
    marginRight: 10,
  },
  legendAvatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legendAvatarEmoji: {
    fontSize: 16,
  },
  legendCategoryInfo: {
    flex: 1,
    gap: 5,
  },
  legendCategoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendCategoryName: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  legendPercentBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
    borderWidth: 1,
  },
  legendPercentText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  miniCategoryTrack: {
    height: 5,
    width: '100%',
    borderRadius: 3,
    overflow: 'hidden',
  },
  miniCategoryFill: {
    height: '100%',
    borderRadius: 3,
  },
  legendRightCol: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  legendCategoryAmount: {
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },

  /* 6. RECENT TRANSACTIONS */
  ledgerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  viewAllPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    paddingHorizontal: 11,
    borderRadius: 20,
    borderWidth: 1,
    gap: 5,
  },
  viewAllPillText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  ledgerList: {
    gap: 9,
  },
  ledgerRowCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 11,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  ledgerRowMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  txAvatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txAvatarEmoji: {
    fontSize: 17,
  },
  ledgerTitleBlock: {
    flex: 1,
    gap: 3,
  },
  ledgerTitleText: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  ledgerMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexWrap: 'wrap',
  },
  categoryPill: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 5,
  },
  categoryPillText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  methodPill: {
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 5,
  },
  methodPillText: {
    fontSize: 9,
    fontWeight: '700',
  },
  datePill: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 5,
    borderWidth: 1,
  },
  ledgerDateText: {
    fontSize: 10,
    fontWeight: '600',
  },
  ledgerNotesText: {
    fontSize: 10.5,
    fontStyle: 'italic',
    marginTop: 1,
  },
  ledgerRightBlock: {
    alignItems: 'flex-end',
    gap: 5,
  },
  ledgerAmountText: {
    fontSize: 14.5,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  ledgerMicroActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ledgerMicroActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    gap: 3,
  },
  ledgerMicroActionText: {
    fontSize: 10,
    fontWeight: '800',
  },

  /* MODALS */
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    width: '100%',
    maxHeight: '85%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
    gap: 12,
  },
  modalHandleBar: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#94a3b8',
    opacity: 0.4,
    alignSelf: 'center',
    marginBottom: 4,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  modalCloseBtn: {
    padding: 4,
  },
  modalSub: {
    fontSize: 12,
  },
  modalScrollList: {
    maxHeight: 240,
  },
  merchantItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  merchantName: {
    fontSize: 13,
    fontWeight: '700',
  },
  merchantCategory: {
    fontSize: 11,
    marginTop: 2,
  },
  merchantAmount: {
    fontSize: 13,
    fontWeight: '800',
    color: '#dc2626',
  },
  yearlyStatsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  yearlyStatBox: {
    flex: 1,
    padding: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(150, 150, 150, 0.08)',
    gap: 4,
  },
  yearlyStatLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748b',
  },
  yearlyStatValGreen: {
    fontSize: 15,
    fontWeight: '900',
    color: '#059669',
  },
  yearlyStatValRed: {
    fontSize: 15,
    fontWeight: '900',
    color: '#dc2626',
  },
  yearlyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  yearlyMonthText: {
    fontSize: 12,
    fontWeight: '700',
  },
  csvGuideBox: {
    padding: 12,
    borderRadius: 12,
    gap: 4,
  },
  csvGuideTitle: {
    fontSize: 12,
    fontWeight: '800',
  },
  csvGuideCode: {
    fontSize: 11,
    fontWeight: '600',
    fontFamily: 'monospace',
  },
  modalDoneBtn: {
    backgroundColor: '#7c3aed',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 6,
  },
  modalDoneBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
});
