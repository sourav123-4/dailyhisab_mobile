import { Deferred } from '../components/Deferred';
import { formatRecordDate, localDateISO } from '../utils/date';
import { emiFor, loanPlan } from '../utils/loanMath';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { TouchableOpacity } from '../components/Touchable';
import { KeyboardAvoidingView } from '../components/KeyboardAvoidingView';
import { Button, Field, money } from '../components/UI';
import { CreditCard, HisabPatch, HisabState, Loan } from '../types';
import { minimumDue } from '../utils/cardDues';
import { useAppTheme } from '../theme/appTheme';
import { AiQuickLine } from '../components/AiQuickLine';
import { AppIcon } from '../components/AppIcon';
import { useHisabAction } from '../navigation/HisabAppContext';
import { isLoanActive } from '../utils/loans';
import { useSheetBottomPadding } from '../components/useSheetBottomPadding';

const ordinal = (n: number) => (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');

export const LoansScreen = React.memo(function LoansScreen({
  state,
  form,
  setForm,
  patch,
  addLoan,
  payEmi,
  removeLoan,
  getCardDues = () => 0,
  recordCardPayment,
  addFromLine,
}: {
  state: HisabState;
  form: any;
  setForm: (form: any) => void;
  patch?: HisabPatch;
  addLoan: (payload?: Partial<Loan> & { creditToBalance?: boolean }) => void;
  payEmi: (loan: Loan) => void;
  removeLoan: (id: string) => void;
  getCardDues?: (cardId: string) => number;
  recordCardPayment?: (card: CreditCard, amount?: number) => void;
  /** "Add with AI": one typed line; resolves to an error to show, or null when saved. */
  addFromLine?: (text: string) => Promise<string | null>;
}) {
  const theme = useAppTheme();
  const sheetBottomPadding = useSheetBottomPadding();
  const setActiveModalOpen = useHisabAction('setActiveModalOpen');
  const [addModalVisible, setAddModalVisible] = useState(false);

  React.useEffect(() => {
    setActiveModalOpen(addModalVisible);
    return () => {
      setActiveModalOpen(false);
    };
  }, [addModalVisible, setActiveModalOpen]);

  const [editingLoanId, setEditingLoanId] = useState<string | null>(null);
  const [hideRemaining, setHideRemaining] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState<'loans' | 'calendar' | 'strategy'>('loans');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLenderFilter, setSelectedLenderFilter] = useState<string>('all');

  // Local loan form state
  const [loanForm, setLoanForm] = useState({
    name: '',
    lender: 'IDFC Bank',
    principal: '',
    remaining: '',
    monthlyEmi: '',
    interestRate: '',
    emiDay: '5',
    tenureMonths: '',
    credit: false,
  });

  const openAddModal = () => {
    setEditingLoanId(null);
    setLoanForm({
      name: '',
      lender: 'IDFC Bank',
      principal: '',
      remaining: '',
      monthlyEmi: '',
      interestRate: '',
      emiDay: '5',
      tenureMonths: '',
      credit: false,
    });
    setAddModalVisible(true);
  };

  const openEditModal = (loan: Loan) => {
    setEditingLoanId(loan.id);
    setLoanForm({
      name: loan.name || '',
      lender: loan.lender || '',
      principal: String(loan.totalPrincipal || ''),
      remaining: String(loan.remainingAmount || ''),
      monthlyEmi: String(loan.monthlyEmi || ''),
      interestRate: loan.interestRate ? String(loan.interestRate) : '',
      emiDay: String(loan.emiDay || 5),
      tenureMonths: loan.tenureMonths ? String(loan.tenureMonths) : '',
      credit: false,
    });
    setAddModalVisible(true);
  };

  const handleSaveLoan = () => {
    if (!loanForm.name.trim()) {
      Alert.alert('Loan Name Required', 'Please enter a name for the loan or EMI.');
      return;
    }
    const rem = parseFloat(loanForm.remaining) || 0;
    const princ = parseFloat(loanForm.principal) || rem;
    const emi = parseFloat(loanForm.monthlyEmi) || 0;
    const day = parseInt(loanForm.emiDay, 10) || 5;
    if (rem <= 0) {
      Alert.alert('Outstanding Amount Required', 'Enter how much is still left to repay on this loan.');
      return;
    }

    if (editingLoanId && patch) {
      patch(current => ({
        loans: current.loans.map(l =>
          l.id === editingLoanId
            ? {
                ...l,
                name: loanForm.name.trim(),
                lender: loanForm.lender,
                totalPrincipal: princ,
                remainingAmount: rem,
                monthlyEmi: emi,
                interestRate: parseFloat(loanForm.interestRate) || 0,
                tenureMonths: Math.round(parseFloat(loanForm.tenureMonths) || 0) || undefined,
                emiDay: Math.min(31, Math.max(1, day)),
                // A balance was entered (rem > 0 is required above), so the loan is open again.
                status: 'Active',
              }
            : l
        ),
      }));
    } else {
      addLoan({
        name: loanForm.name.trim(),
        lender: loanForm.lender,
        totalPrincipal: princ,
        remainingAmount: rem,
        monthlyEmi: emi,
        interestRate: parseFloat(loanForm.interestRate) || 0,
        tenureMonths: Math.round(parseFloat(loanForm.tenureMonths) || 0) || undefined,
        emiDay: Math.min(31, Math.max(1, day)),
        creditToBalance: loanForm.credit,
      });
    }

    setAddModalVisible(false);
  };

  // Open loans first; paid-off ones stay listed below for the record.
  const displayLoans: Loan[] = useMemo(() => {
    const loans = state.loans || [];
    return [...loans.filter(isLoanActive), ...loans.filter(l => !isLoanActive(l))];
  }, [state.loans]);

  // Overall Statistics
  const loanStats = useMemo(() => {
    let totalPrincipal = 0;
    let totalRemaining = 0;
    let totalMonthlyEmi = 0;
    let activeLoanCount = 0;

    displayLoans.forEach(l => {
      const p = Number(l.totalPrincipal) || 0;
      const r = Math.max(0, Number(l.remainingAmount) || 0);

      totalPrincipal += p;
      totalRemaining += r;
      if (isLoanActive(l)) {
        totalMonthlyEmi += Number(l.monthlyEmi) || 0;
        activeLoanCount += 1;
      }
    });

    const totalPaid = Math.max(0, totalPrincipal - totalRemaining);
    const paidPercent = totalPrincipal > 0 ? Math.round((totalPaid / totalPrincipal) * 100) : 0;

    return {
      totalPrincipal,
      totalRemaining,
      totalPaid,
      totalMonthlyEmi,
      paidPercent,
      activeLoanCount,
    };
  }, [displayLoans]);

  // Credit card dues: spends not paid yet. They are owed, so they are listed here; the balance
  // goes down only when the bill is paid.
  const cardsWithDues = useMemo(
    () => (state.creditCards || []).map(card => ({ card, dues: getCardDues(card.id) })).filter(c => c.dues > 0),
    [state.creditCards, state.transactions, getCardDues],
  );
  const cardDuesTotal = cardsWithDues.reduce((sum, c) => sum + c.dues, 0);

  const handlePayCard = (card: CreditCard, dues: number) => {
    if (!recordCardPayment) return;
    const min = minimumDue(dues);
    Alert.alert(
      `Pay ${card.name}`,
      `Due now: ${money(dues, state.currency)}. The amount you pay is cut from your balance.`,
      [
        { text: 'Cancel', style: 'cancel' },
        ...(min < dues ? [{ text: `Minimum ${money(min, state.currency)}`, onPress: () => recordCardPayment(card, min) }] : []),
        { text: `Pay full ${money(dues, state.currency)}`, onPress: () => recordCardPayment(card, dues) },
      ],
    );
  };

  // Lenders list
  const lenders = useMemo(() => {
    const set = new Set<string>();
    displayLoans.forEach(l => {
      if (l.lender) set.add(l.lender);
    });
    return ['all', ...Array.from(set)];
  }, [displayLoans]);

  // Filtered loans
  const filteredLoans = useMemo(() => {
    let list = displayLoans;
    if (selectedLenderFilter !== 'all') {
      list = list.filter(
        l => l.lender?.toLowerCase() === selectedLenderFilter.toLowerCase()
      );
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        l =>
          l.name?.toLowerCase().includes(q) ||
          l.lender?.toLowerCase().includes(q)
      );
    }
    return list;
  }, [displayLoans, selectedLenderFilter, searchQuery]);

  // Loan theme helper
  const getLoanTheme = (lender?: string, name?: string) => {
    const text = `${lender || ''} ${name || ''}`.toLowerCase();
    if (text.includes('idfc')) {
      return { bg: '#881337', lightBg: theme.dark ? '#3b0716' : '#ffe4e6', color: '#e11d48', emoji: '💳' };
    }
    if (text.includes('hdfc')) {
      return { bg: '#1e3a8a', lightBg: theme.dark ? '#172554' : '#dbeafe', color: '#2563eb', emoji: '🏦' };
    }
    if (text.includes('sbi')) {
      return { bg: '#0369a1', lightBg: theme.dark ? '#082f49' : '#e0f2fe', color: '#0284c7', emoji: '🏛' };
    }
    if (text.includes('bajaj')) {
      return { bg: '#d97706', lightBg: theme.dark ? '#451a03' : '#fef3c7', color: '#f59e0b', emoji: '⚡' };
    }
    return { bg: '#6d28d9', lightBg: theme.dark ? '#2e1065' : '#ede9fe', color: '#7c3aed', emoji: '📄' };
  };

  // The app asks before deleting, including whether to remove the loan's entries in Daily Hisab.
  const handleDeleteLoan = (loan: Loan) => removeLoan(loan.id);

  const handlePayEmiAction = (loan: Loan) => {
    payEmi(loan);
  };

  return (
    <View style={styles.container}>
      {addFromLine ? (
        <AiQuickLine
          placeholder="e.g. home loan 5 lakh SBI 8.5% 5 years"
          examples={['home loan 5 lakh SBI 8.5% 5 years', 'personal loan 2 lakh Bajaj EMI 9500 credited to account', 'bike loan 60000 12 months', 'paid SBI loan EMI 12000']}
          onSubmit={addFromLine}
        />
      ) : null}

      {/* 1. TOTAL DEBT & EMI HERO CARD */}
      <View style={[styles.heroCard, { backgroundColor: theme.hero, borderColor: theme.heroBorder, shadowColor: theme.hero }]}>
        {/* Top Label & Eye Toggle */}
        <View style={styles.heroTopRow}>
          <View style={styles.heroBadge}>
            <Text style={styles.heroBadgeIcon}>💳</Text>
            <Text style={styles.heroBadgeText}>TOTAL LOANS & EMIs</Text>
          </View>
          <TouchableOpacity
            onPress={() => setHideRemaining(!hideRemaining)}
            style={styles.eyeToggle}
            activeOpacity={0.7}
          >
            <AppIcon name={hideRemaining ? 'eye-off' : 'eye'} size={16} color="#ffffff" />
          </TouchableOpacity>
        </View>

        {/* Large Amount */}
        <Text style={styles.heroAmount} numberOfLines={1}>
          {hideRemaining ? '••••••••' : money(loanStats.totalRemaining + cardDuesTotal, state.currency)}
        </Text>

        {/* Subtext info */}
        <Text style={styles.heroSubText}>
          {loanStats.activeLoanCount} active accounts • {money(loanStats.totalMonthlyEmi, state.currency)}/mo EMI
          {cardDuesTotal > 0 ? ` • card dues ${hideRemaining ? '••••' : money(cardDuesTotal, state.currency)}` : ''}
        </Text>

        {/* Progress Bar */}
        <View style={styles.heroProgressTrack}>
          <View
            style={[
              styles.heroProgressFill,
              { width: `${Math.min(100, Math.max(5, loanStats.paidPercent))}%` },
            ]}
          />
        </View>

        {/* Foot Stats Row */}
        <View style={styles.heroFootRow}>
          <Text style={styles.heroFootText}>
            Paid {money(loanStats.totalPaid, state.currency)} of {money(loanStats.totalPrincipal, state.currency)}
          </Text>
          <Text style={styles.heroFootPercent}>{loanStats.paidPercent}% Cleared</Text>
        </View>
      </View>

      {/* 2. TOP 3 KPI SUMMARY CARDS */}
      <View style={styles.kpiCardsRow}>
        {/* Active Loans */}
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
            <Text style={styles.kpiIconEmoji}>💳</Text>
          </View>
          <Text style={[styles.kpiTitle, { color: theme.subtle }]} numberOfLines={1}>
            Accounts
          </Text>
          <Text style={[styles.kpiAmountPurple, { color: theme.primary }]} numberOfLines={1}>
            {loanStats.activeLoanCount} Loans
          </Text>
          <Text style={[styles.kpiSubText, { color: theme.subtle }]} numberOfLines={1}>
            {lenders.length - 1 || 2} Lenders
          </Text>
        </View>

        {/* Monthly EMI */}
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
                backgroundColor: theme.dangerSoft,
                borderColor: theme.dangerSoft,
              },
            ]}
          >
            <Text style={styles.kpiIconEmoji}>📅</Text>
          </View>
          <Text style={[styles.kpiTitle, { color: theme.subtle }]} numberOfLines={1}>
            Monthly EMI
          </Text>
          <Text style={[styles.kpiAmountRed, { color: theme.danger }]} numberOfLines={1}>
            {money(loanStats.totalMonthlyEmi, state.currency)}
          </Text>
          <Text style={[styles.kpiSubText, { color: theme.subtle }]} numberOfLines={1}>
            Due this month
          </Text>
        </View>

        {/* Cleared Percentage */}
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
                backgroundColor: theme.successSoft,
                borderColor: theme.successSoft,
              },
            ]}
          >
            <Text style={styles.kpiIconEmoji}>🏁</Text>
          </View>
          <Text style={[styles.kpiTitle, { color: theme.subtle }]} numberOfLines={1}>
            Repaid
          </Text>
          <Text style={[styles.kpiAmountGreen, { color: theme.success }]} numberOfLines={1}>
            {loanStats.paidPercent}%
          </Text>
          <Text style={[styles.kpiSubText, { color: theme.subtle }]} numberOfLines={1}>
            {money(loanStats.totalPaid, state.currency)} paid
          </Text>
        </View>
      </View>

      {/* CREDIT CARD DUES: owed, cut from the balance only when the bill is paid */}
      {cardsWithDues.length > 0 ? (
        <View style={[styles.controlCard, { backgroundColor: theme.surface, borderColor: theme.borderSoft || theme.border }]}>
          <View>
            <Text style={[styles.sectionHeading, { color: theme.text }]}>Credit card dues</Text>
            <Text style={[styles.sectionSubHeading, { color: theme.subtle }]}>
              {money(cardDuesTotal, state.currency)} to pay later • not cut from your balance until you pay
            </Text>
          </View>
          {cardsWithDues.map(({ card, dues }) => (
            <View key={card.id} style={styles.cardDuesRow}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.cardDuesName, { color: theme.text }]} numberOfLines={1}>{card.name}</Text>
                <Text style={[styles.sectionSubHeading, { color: theme.subtle }]} numberOfLines={1}>
                  Due {hideRemaining ? '••••' : money(dues, state.currency)}{card.dueDay ? ` • by the ${card.dueDay}${ordinal(card.dueDay)}` : ''}
                </Text>
              </View>
              {recordCardPayment ? (
                <TouchableOpacity
                  onPress={() => handlePayCard(card, dues)}
                  style={[styles.cardPayBtn, { backgroundColor: theme.primary }]}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel={`Pay ${card.name} bill`}
                >
                  <Text style={styles.cardPayBtnText}>Pay bill</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}

      {/* 3. SECTION CONTROL & SUBTABS */}
      <View
        style={[
          styles.controlCard,
          {
            backgroundColor: theme.surface,
            borderColor: theme.borderSoft || theme.border,
          },
        ]}
      >
        <View style={styles.sectionHeaderRow}>
          <View>
            <Text style={[styles.sectionHeading, { color: theme.text }]}>Active Loan Accounts</Text>
            <Text style={[styles.sectionSubHeading, { color: theme.subtle }]}>
              {loanStats.activeLoanCount} loans • {money(loanStats.totalMonthlyEmi, state.currency)}/mo EMI
            </Text>
          </View>
          <TouchableOpacity
            onPress={openAddModal}
            style={[styles.addNewLoanBtn, { backgroundColor: theme.primary }]}
            activeOpacity={0.85}
          >
            <AppIcon name="plus" size={13} color="#ffffff" />
            <Text style={styles.addNewLoanBtnText}>Add Loan</Text>
          </TouchableOpacity>
        </View>

        {/* Subtabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.subTabsScrollContent}
          keyboardShouldPersistTaps="always"
        >
          {[
            { key: 'loans', label: `Loans (${loanStats.activeLoanCount})`, icon: '💳' },
            { key: 'calendar', label: 'EMI Schedule', icon: '📅' },
            { key: 'strategy', label: 'Debt Snowball', icon: '⚡' },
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

        {/* Search Bar & Lender Filters */}
        {activeSubTab === 'loans' && (
          <View style={styles.searchAndLenderFilterBox}>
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
                placeholder="Search loan name, bank, lender..."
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

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.lenderChipsScroll}
              keyboardShouldPersistTaps="always"
            >
              {lenders.map(lender => {
                const isSelected = selectedLenderFilter === lender;
                return (
                  <TouchableOpacity
                    key={lender}
                    onPress={() => setSelectedLenderFilter(lender)}
                    style={[
                      styles.lenderChip,
                      isSelected
                        ? { backgroundColor: theme.primary }
                        : { backgroundColor: theme.surfaceAlt || 'rgba(148, 163, 184, 0.08)', borderColor: theme.borderSoft || theme.border, borderWidth: 1 },
                    ]}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.lenderChipText,
                        { color: isSelected ? '#ffffff' : theme.subtle, fontWeight: isSelected ? '800' : '600' },
                      ]}
                    >
                      {lender === 'all' ? 'All Lenders' : lender}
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
      {/* 4. TAB 1: LOAN CARDS LIST */}
      {activeSubTab === 'loans' && (
        <View style={styles.listContainer}>
          {filteredLoans.length === 0 ? (
            <View
              style={[
                styles.emptyCard,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.borderSoft || theme.border,
                },
              ]}
            >
              <Text style={{ fontSize: 32 }}>💳</Text>
              <Text style={[styles.emptyTitle, { color: theme.text }]}>No Loan Accounts Found</Text>
              <Text style={[styles.emptySub, { color: theme.subtle }]}>
                {searchQuery ? 'Try adjusting your search query' : 'Tap "Add Loan" to track your first EMI.'}
              </Text>
              <TouchableOpacity onPress={openAddModal} style={[styles.addNewLoanBtn, { backgroundColor: theme.primary }]}>
                <Text style={styles.addNewLoanBtnText}>Add First Loan</Text>
              </TouchableOpacity>
            </View>
          ) : (
            filteredLoans.map(loan => {
              const princ = Number(loan.totalPrincipal) || 0;
              const rem = Number(loan.remainingAmount) || 0;
              const paid = Math.max(0, princ - rem);
              const pct = princ > 0 ? Math.round((paid / princ) * 100) : 0;
              const loanTheme = getLoanTheme(loan.lender, loan.name);
              const active = isLoanActive(loan);

              return (
                <View
                  key={loan.id}
                  style={[
                    styles.loanCard,
                    {
                      backgroundColor: theme.surface,
                      borderColor: theme.borderSoft || theme.border,
                    },
                  ]}
                >
                  {/* Top Row: Avatar + Name + Active Badge */}
                  <View style={styles.loanCardMainRow}>
                    <View
                      style={[
                        styles.loanAvatarCircle,
                        {
                          backgroundColor: loanTheme.lightBg,
                          borderColor: loanTheme.bg,
                        },
                      ]}
                    >
                      <Text style={styles.loanAvatarEmoji}>{loanTheme.emoji}</Text>
                    </View>

                    <View style={styles.loanInfoCol}>
                      <Text style={[styles.loanNameText, { color: theme.text }]} numberOfLines={1}>
                        {loan.name}
                      </Text>
                      <View style={styles.loanPillsRow}>
                        <View style={[styles.lenderBadgePill, { backgroundColor: theme.surfaceAlt || '#f1f5f9' }]}>
                          <Text style={[styles.lenderBadgeText, { color: theme.subtle }]}>
                            {loan.lender || 'Bank Loan'}
                          </Text>
                        </View>
                        <View style={styles.emiDayBadgePill}>
                          <Text style={[styles.emiDayBadgeText, { color: theme.danger }]}>
                            Due Day {loan.emiDay || '5'}
                          </Text>
                        </View>
                      </View>
                    </View>

                    <View style={[styles.activeStatusPill, !active && styles.paidOffStatusPill]}>
                      <Text style={[styles.activeStatusText, { color: theme.success }, !active && styles.paidOffStatusText]}>
                        {active ? 'ACTIVE' : 'PAID OFF'}
                      </Text>
                    </View>
                  </View>

                  {/* Amounts Grid */}
                  <View style={styles.loanAmountsGrid}>
                    <View style={styles.loanAmountCol}>
                      <Text style={[styles.loanAmountLabel, { color: theme.subtle }]}>Remaining Balance</Text>
                      <Text style={[styles.loanAmountValRed, { color: theme.danger }]}>
                        {hideRemaining ? '••••••' : money(rem, state.currency)}
                      </Text>
                    </View>
                    <View style={styles.loanAmountCol}>
                      <Text style={[styles.loanAmountLabel, { color: theme.subtle }]}>Monthly EMI</Text>
                      <Text style={[styles.loanAmountValPurple, { color: theme.primary }]}>
                        {money(loan.monthlyEmi, state.currency)}
                      </Text>
                    </View>
                  </View>

                  {(() => {
                    // EMIs left, payoff date and interest still to pay
                    const plan = active ? loanPlan(loan, localDateISO()) : null;
                    if (!plan) return null;
                    return (
                      <Text style={[styles.loanPlanLine, { color: theme.muted }]} numberOfLines={2}>
                        {plan.emisLeft} EMIs left · paid off {formatRecordDate(plan.payoffDate).label}
                        {Number(loan.interestRate) > 0 ? ` · ${money(plan.interestLeft, state.currency)} interest to go` : ''}
                      </Text>
                    );
                  })()}

                  {/* Repayment Progress Bar */}
                  <View style={styles.repaymentProgressBox}>
                    <View style={styles.repaymentProgressTrack}>
                      <View
                        style={[
                          styles.repaymentProgressBar,
                          {
                            width: `${Math.min(100, Math.max(5, pct))}%`,
                            backgroundColor: pct >= 80 ? theme.success : theme.primary,
                          },
                        ]}
                      />
                    </View>
                    <View style={styles.repaymentProgressLabels}>
                      <Text style={[styles.repaymentProgressText, { color: theme.subtle }]}>
                        Principal: {money(princ, state.currency)}
                      </Text>
                      <Text style={[styles.repaymentProgressPercent, { color: theme.text }]}>
                        {pct}% Paid
                      </Text>
                    </View>
                  </View>

                  {/* Bottom Actions Row */}
                  <View
                    style={[
                      styles.loanBottomStrip,
                      { borderTopColor: theme.borderSoft || 'rgba(148, 163, 184, 0.12)' },
                    ]}
                  >
                    {active ? (
                      <TouchableOpacity
                        onPress={() => handlePayEmiAction(loan)}
                        style={[styles.payEmiActionBtn, { backgroundColor: theme.primary }]}
                        activeOpacity={0.85}
                      >
                        <Text style={styles.payEmiActionBtnText}>⚡ Pay Monthly EMI</Text>
                      </TouchableOpacity>
                    ) : (
                      <Text style={[styles.paidOffNote, { color: theme.subtle }]}>✅ Fully repaid</Text>
                    )}

                    <View style={styles.loanMicroActionsRow}>
                      <TouchableOpacity
                        onPress={() => openEditModal(loan)}
                        style={[
                          styles.iconOnlyActionBtn,
                          {
                            backgroundColor: theme.surfaceAlt,
                            borderColor: theme.borderSoft || theme.border,
                          },
                        ]}
                        activeOpacity={0.7}
                        accessibilityRole="button"
                        accessibilityLabel={`Edit ${loan.name}`}
                      >
                        <AppIcon name="edit" size={11} color={theme.text} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleDeleteLoan(loan)}
                        accessibilityRole="button"
                        accessibilityLabel={`Delete ${loan.name}`}
                        style={[
                          styles.iconOnlyActionBtn,
                          {
                            backgroundColor: theme.surface,
                            borderColor: theme.dangerSoft,
                          },
                        ]}
                        activeOpacity={0.7}
                      >
                        <AppIcon name="trash" size={11} color={theme.danger} />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </View>
      )}

      {/* 5. TAB 2: EMI SCHEDULE CALENDAR */}
      {activeSubTab === 'calendar' && (
        <View style={styles.listContainer}>
          <View
            style={[
              styles.scheduleBannerCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.primarySoft,
              },
            ]}
          >
            <Text style={{ fontSize: 24 }}>📅</Text>
            <View style={{ flex: 1 }}>
              <Text style={[styles.scheduleBannerTitle, { color: theme.primary }]}>
                Upcoming EMI Outflows
              </Text>
              <Text style={[styles.scheduleBannerSub, { color: theme.subtle }]}>
                {money(loanStats.totalMonthlyEmi, state.currency)} due across {loanStats.activeLoanCount} loans this month
              </Text>
            </View>
          </View>

          {displayLoans.map(loan => (
            <View
              key={loan.id}
              style={[
                styles.scheduleItemCard,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.borderSoft || theme.border,
                },
              ]}
            >
              <View style={styles.scheduleItemLeft}>
                <View style={styles.scheduleDateBadge}>
                  <Text style={[styles.scheduleDateDay, { color: theme.danger }]}>{loan.emiDay || '5'}</Text>
                  <Text style={[styles.scheduleDateMonth, { color: theme.danger }]}>SEP</Text>
                </View>
                <View>
                  <Text style={[styles.scheduleLoanName, { color: theme.text }]}>{loan.name}</Text>
                  <Text style={[styles.scheduleLender, { color: theme.subtle }]}>{loan.lender || 'Bank'}</Text>
                </View>
              </View>
              <View style={styles.scheduleItemRight}>
                <Text style={[styles.scheduleAmount, { color: theme.danger }]}>
                  {money(loan.monthlyEmi, state.currency)}
                </Text>
                <TouchableOpacity
                  onPress={() => handlePayEmiAction(loan)}
                  style={[styles.payEmiMiniBtn, { backgroundColor: theme.primary }]}
                >
                  <Text style={styles.payEmiMiniBtnText}>Pay</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* 6. TAB 3: DEBT SNOWBALL STRATEGY */}
      {activeSubTab === 'strategy' && (
        <View style={styles.listContainer}>
          <View
            style={[
              styles.strategyCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.borderSoft || theme.border,
              },
            ]}
          >
            <View style={styles.strategyHeader}>
              <Text style={{ fontSize: 24 }}>⚡</Text>
              <View>
                <Text style={[styles.strategyTitle, { color: theme.text }]}>Debt Avalanche & Snowball</Text>
                <Text style={[styles.strategySub, { color: theme.subtle }]}>
                  Prioritized by lowest remaining balance to accelerate loan freedom
                </Text>
              </View>
            </View>

            <View style={styles.strategyList}>
              {[...displayLoans]
                .sort((a, b) => a.remainingAmount - b.remainingAmount)
                .map((loan, idx) => (
                  <View key={loan.id} style={styles.strategyRow}>
                    <View style={styles.strategyRankCircle}>
                      <Text style={[styles.strategyRankText, { color: theme.primary }]}>#{idx + 1}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.strategyLoanName, { color: theme.text }]}>{loan.name}</Text>
                      <Text style={[styles.strategyRemainingText, { color: theme.subtle }]}>
                        Remaining: <Text style={{ fontWeight: '700', color: theme.text }}>{money(loan.remainingAmount, state.currency)}</Text>
                      </Text>
                    </View>
                    <View style={styles.strategyEmiBadge}>
                      <Text style={styles.strategyEmiText}>{money(loan.monthlyEmi, state.currency)}/mo</Text>
                    </View>
                  </View>
                ))}
            </View>
          </View>
        </View>
      )}

      </Deferred>
      {/* 7. ADD LOAN MODAL */}
      <Modal
        visible={addModalVisible}
        animationType="slide"
        transparent
        statusBarTranslucent navigationBarTranslucent
        onRequestClose={() => setAddModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior="padding"
          style={styles.modalBackdrop}
        >
          <Pressable
            style={styles.modalBackdropPressable}
            onPress={() => setAddModalVisible(false)}
          />
          <View
            style={[
              styles.modalSheet,
              {
                paddingBottom: sheetBottomPadding, backgroundColor: theme.surface,
                borderColor: theme.borderSoft || theme.border,
              },
            ]}
          >
            <View style={styles.modalHandleBar} />

              <View style={styles.modalHeader}>
                <View>
                  <Text style={[styles.modalTitle, { color: theme.text }]}>{editingLoanId ? 'Edit Loan / EMI' : 'Add New Loan / EMI'}</Text>
                  <Text style={[styles.modalSub, { color: theme.subtle }]}>
                    Track loan repayment, principal balance and monthly EMI
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setAddModalVisible(false)}
                  style={[styles.modalCloseBtn, { backgroundColor: theme.surfaceAlt || 'rgba(0,0,0,0.05)' }]}
                >
                  <AppIcon name="close" size={13} color={theme.text} />
                </TouchableOpacity>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                style={{ flexShrink: 1 }}
                contentContainerStyle={{ paddingBottom: 32 }}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
              >
                {/* Lender Selector Chips */}
                <View style={styles.modalSection}>
                  <Text style={[styles.modalFieldLabel, { color: theme.text }]}>Bank / Lender</Text>
                  <View style={styles.lenderChipsRow}>
                    {['IDFC Bank', 'HDFC Bank', 'SBI Bank', 'Bajaj Finserv', 'ICICI Bank', 'Axis Bank'].map(b => {
                      const sel = loanForm.lender === b;
                      return (
                        <TouchableOpacity
                          key={b}
                          onPress={() => setLoanForm({ ...loanForm, lender: b })}
                          style={[
                            styles.lenderSelectChip,
                            sel
                              ? { backgroundColor: theme.primary, borderColor: theme.primary }
                              : { backgroundColor: theme.surfaceAlt || 'rgba(148, 163, 184, 0.08)', borderColor: theme.borderSoft || theme.border },
                          ]}
                          activeOpacity={0.7}
                        >
                          <Text
                            style={[
                              styles.lenderSelectChipText,
                              { color: sel ? '#ffffff' : theme.text, fontWeight: sel ? '800' : '500' },
                            ]}
                          >
                            {b}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                {/* Loan Name */}
                <Field
                  label="Loan Name *"
                  value={loanForm.name}
                  onChangeText={v => setLoanForm({ ...loanForm, name: v })}
                  placeholder="e.g. IDFC Credit Card Loan, Car EMI..."
                  autoFocus
                />

                {/* Principal and Remaining */}
                <View style={styles.twoColsRow}>
                  <View style={{ flex: 1 }}>
                    <Field
                      label="Remaining Amount (₹) *"
                      value={loanForm.remaining}
                      onChangeText={v => setLoanForm({ ...loanForm, remaining: v })}
                      placeholder="0.00"
                      keyboardType="decimal-pad"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Field
                      label="Total Principal (₹)"
                      value={loanForm.principal}
                      onChangeText={v => setLoanForm({ ...loanForm, principal: v })}
                      placeholder="0.00"
                      keyboardType="decimal-pad"
                    />
                  </View>
                </View>

                {/* Monthly EMI and Due Day */}
                <View style={styles.twoColsRow}>
                  <View style={{ flex: 1 }}>
                    <Field
                      label="Monthly EMI (₹) *"
                      value={loanForm.monthlyEmi}
                      onChangeText={v => setLoanForm({ ...loanForm, monthlyEmi: v })}
                      placeholder="0.00"
                      keyboardType="decimal-pad"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Field
                      label="EMI Due Day (1-31)"
                      value={loanForm.emiDay}
                      onChangeText={v => setLoanForm({ ...loanForm, emiDay: v })}
                      placeholder="5"
                      keyboardType="number-pad"
                      maxLength={2}
                    />
                  </View>
                </View>

                {/* Interest rate and tenure: the EMI, payoff date and interest are worked out */}
                <View style={styles.twoColsRow}>
                  <View style={{ flex: 1 }}>
                    <Field
                      label="Interest rate (% a year)"
                      value={loanForm.interestRate}
                      onChangeText={v => setLoanForm({ ...loanForm, interestRate: v })}
                      placeholder="e.g. 10.5"
                      keyboardType="decimal-pad"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Field
                      label="Tenure left (months)"
                      value={loanForm.tenureMonths}
                      onChangeText={v => setLoanForm({ ...loanForm, tenureMonths: v })}
                      placeholder="e.g. 60"
                      keyboardType="number-pad"
                    />
                  </View>
                </View>
                {(() => {
                  const bal = parseFloat(loanForm.remaining) || 0;
                  const rate = parseFloat(loanForm.interestRate) || 0;
                  const tenure = Math.round(parseFloat(loanForm.tenureMonths) || 0);
                  const suggested = bal > 0 && tenure > 0 ? Math.round(emiFor(bal, rate, tenure)) : 0;
                  const emi = parseFloat(loanForm.monthlyEmi) || 0;
                  const plan = loanPlan(
                    { id: 'preview', name: loanForm.name, lender: loanForm.lender, totalPrincipal: bal, remainingAmount: bal, monthlyEmi: emi, interestRate: rate, emiDay: parseInt(loanForm.emiDay, 10) || 5, status: 'Active' },
                    localDateISO(),
                  );
                  const tooSmall = bal > 0 && emi > 0 && rate > 0 && emi <= (bal * rate) / 1200;
                  return (
                    <>
                      {suggested > 0 && Math.abs(suggested - emi) >= 1 ? (
                        <TouchableOpacity
                          onPress={() => setLoanForm({ ...loanForm, monthlyEmi: String(suggested) })}
                          style={[styles.emiSuggest, { backgroundColor: theme.primarySoft, borderColor: theme.primary }]}
                          activeOpacity={0.8}
                        >
                          <Text style={[styles.emiSuggestText, { color: theme.primary }]}>
                            Use EMI {money(suggested, state.currency)} ({tenure} months at {rate}%) ›
                          </Text>
                        </TouchableOpacity>
                      ) : null}
                      {tooSmall ? (
                        <Text style={[styles.emiWarn, { color: theme.danger }]}>This EMI does not cover the monthly interest, so the loan would never close.</Text>
                      ) : plan ? (
                        <View style={[styles.planBox, { backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft }]}>
                          <Text style={[styles.planTitle, { color: theme.text }]}>
                            {plan.emisLeft} EMIs left · paid off {formatRecordDate(plan.payoffDate).label}
                          </Text>
                          <Text style={[styles.planSub, { color: theme.muted }]}>
                            {rate > 0
                              ? `Interest still to pay ${money(plan.interestLeft, state.currency)} · next EMI: ${money(plan.next.interest, state.currency)} interest + ${money(plan.next.principal, state.currency)} principal`
                              : 'No interest entered: the whole EMI reduces the loan.'}
                          </Text>
                        </View>
                      ) : null}
                    </>
                  );
                })()}

                {!editingLoanId ? (
                  <TouchableOpacity
                    onPress={() => setLoanForm({ ...loanForm, credit: !loanForm.credit })}
                    activeOpacity={0.8}
                    accessibilityRole="switch"
                    accessibilityState={{ checked: loanForm.credit }}
                    style={[styles.creditRow, { backgroundColor: loanForm.credit ? theme.successSoft : theme.surfaceAlt, borderColor: loanForm.credit ? theme.success : theme.borderSoft }]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.planTitle, { color: theme.text }]}>Loan amount paid into my account</Text>
                      <Text style={[styles.planSub, { color: theme.muted }]}>
                        {loanForm.credit
                          ? 'The loan amount is added to your balance today (personal loans).'
                          : 'Off: the money went to a seller or bank (home, car, gold loans).'}
                      </Text>
                    </View>
                    <View style={[styles.creditToggle, { backgroundColor: loanForm.credit ? theme.success : theme.border }]}>
                      <View style={[styles.creditKnob, { alignSelf: loanForm.credit ? 'flex-end' : 'flex-start' }]} />
                    </View>
                  </TouchableOpacity>
                ) : null}

                <View style={{ marginTop: 16, marginBottom: 24 }}>
                  <Button
                    label="Save Loan Account"
                    onPress={handleSaveLoan}
                    tone="primary"
                  />
                </View>
              </ScrollView>
            </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
});

const styles = StyleSheet.create({
  emiSuggest: { borderWidth: 1, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, marginTop: 10 },
  emiSuggestText: { fontSize: 13, fontWeight: '800' },
  emiWarn: { fontSize: 12, fontWeight: '700', marginTop: 10 },
  planBox: { borderWidth: 1, borderRadius: 12, padding: 12, marginTop: 10 },
  planTitle: { fontSize: 14, fontWeight: '800' },
  planSub: { fontSize: 12, marginTop: 3, lineHeight: 16 },
  loanPlanLine: { fontSize: 12, fontWeight: '700', marginTop: 6 },
  creditRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 14, padding: 12, marginTop: 14 },
  creditToggle: { width: 44, height: 26, borderRadius: 13, padding: 3, justifyContent: 'center' },
  creditKnob: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#ffffff' },
  container: {
    gap: 14,
    paddingBottom: 24,
  },

  /* 1. HERO TOTAL REMAINING CARD */
  heroCard: {
    backgroundColor: '#3b0764',
    borderRadius: 22,
    padding: 18,
    shadowColor: '#3b0764',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(192, 132, 252, 0.25)',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  heroBadgeIcon: {
    fontSize: 14,
  },
  heroBadgeText: {
    color: '#ddd6fe',
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  eyeToggle: {
    padding: 4,
  },
  heroAmount: {
    color: '#ffffff',
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: -0.6,
  },
  heroSubText: {
    color: '#c4b5fd',
    fontSize: 12,
    fontWeight: '500',
  },
  heroProgressTrack: {
    height: 7,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 4,
    overflow: 'hidden',
    marginTop: 4,
  },
  heroProgressFill: {
    height: '100%',
    backgroundColor: '#4ade80',
    borderRadius: 4,
  },
  heroFootRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  heroFootText: {
    color: '#ddd6fe',
    fontSize: 11,
    fontWeight: '600',
  },
  heroFootPercent: {
    color: '#4ade80',
    fontSize: 11.5,
    fontWeight: '800',
  },

  /* 2. TOP 3 KPI SUMMARY CARDS */
  kpiCardsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  kpiCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 10,
    gap: 4,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 2,
  },
  kpiIconBox: {
    width: 28,
    height: 28,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  kpiIconEmoji: {
    fontSize: 14,
  },
  kpiTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  kpiAmountPurple: {
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  kpiAmountRed: {
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  kpiAmountGreen: {
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  kpiSubText: {
    fontSize: 10,
    fontWeight: '500',
    lineHeight: 12,
  },

  /* 3. SECTION CONTROL & SUBTABS */
  cardDuesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cardDuesName: {
    fontSize: 14,
    fontWeight: '700',
  },
  cardPayBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  cardPayBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  controlCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 2,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  sectionSubHeading: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 2,
  },
  addNewLoanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#7c3aed',
    paddingHorizontal: 13,
    paddingVertical: 7.5,
    borderRadius: 12,
    gap: 5,
    shadowColor: '#7c3aed',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  addNewLoanBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
  subTabsScrollContent: {
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 2,
    paddingRight: 20,
  },
  subTabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    gap: 5,
  },
  subTabPillIcon: {
    fontSize: 12,
  },
  subTabPillText: {
    fontSize: 12,
  },
  searchAndLenderFilterBox: {
    gap: 8,
    marginTop: -2,
  },
  searchBarBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    height: 40,
    gap: 8,
  },
  searchInputText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '500',
    paddingVertical: 0,
  },
  lenderChipsScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  lenderChip: {
    paddingHorizontal: 10,
    paddingVertical: 4.5,
    borderRadius: 9,
  },
  lenderChipText: {
    fontSize: 11,
  },

  /* 4. LOAN CARDS LIST */
  listContainer: {
    gap: 10,
  },
  loanCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    gap: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.02,
    shadowRadius: 4,
    elevation: 1,
  },
  loanCardMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  loanAvatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loanAvatarEmoji: {
    fontSize: 18,
  },
  loanInfoCol: {
    flex: 1,
    gap: 3,
  },
  loanNameText: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  loanPillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  lenderBadgePill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  lenderBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  emiDayBadgePill: {
    backgroundColor: '#fee2e2',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  emiDayBadgeText: {
    color: '#e11d48',
    fontSize: 9.5,
    fontWeight: '800',
  },
  activeStatusPill: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  activeStatusText: {
    color: '#15803d',
    fontSize: 10,
    fontWeight: '900',
  },  paidOffStatusPill: {
    backgroundColor: 'rgba(148, 163, 184, 0.15)',
    borderColor: 'rgba(148, 163, 184, 0.4)',
  },
  paidOffStatusText: {
    color: '#94a3b8',
  },
  paidOffNote: {
    fontSize: 12.5,
    fontWeight: '700',
  },

  loanAmountsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  loanAmountCol: {
    gap: 2,
  },
  loanAmountLabel: {
    fontSize: 10.5,
    fontWeight: '500',
  },
  loanAmountValRed: {
    fontSize: 14.5,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  loanAmountValPurple: {
    fontSize: 14.5,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  repaymentProgressBox: {
    gap: 4,
  },
  repaymentProgressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(148, 163, 184, 0.15)',
    overflow: 'hidden',
  },
  repaymentProgressBar: {
    height: '100%',
    borderRadius: 3,
  },
  repaymentProgressLabels: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  repaymentProgressText: {
    fontSize: 10.5,
    fontWeight: '500',
  },
  repaymentProgressPercent: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  loanBottomStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
  },
  payEmiActionBtn: {
    backgroundColor: '#7c3aed',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  payEmiActionBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },
  loanMicroActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconOnlyActionBtn: {
    width: 26,
    height: 26,
    borderRadius: 7,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* 5. EMI SCHEDULE */
  scheduleBannerCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  scheduleBannerTitle: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  scheduleBannerSub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  scheduleItemCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  scheduleItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  scheduleDateBadge: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#fee2e2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scheduleDateDay: {
    color: '#e11d48',
    fontSize: 14,
    fontWeight: '900',
  },
  scheduleDateMonth: {
    color: '#e11d48',
    fontSize: 8.5,
    fontWeight: '800',
  },
  scheduleLoanName: {
    fontSize: 13,
    fontWeight: '800',
  },
  scheduleLender: {
    fontSize: 11,
    marginTop: 1,
  },
  scheduleItemRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  scheduleAmount: {
    fontSize: 13.5,
    fontWeight: '900',
  },
  payEmiMiniBtn: {
    backgroundColor: '#6366f1',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  payEmiMiniBtnText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
  },

  /* 6. STRATEGY */
  strategyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  strategyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  strategyTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  strategySub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  strategyList: {
    gap: 8,
  },
  strategyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.1)',
  },
  strategyRankCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#ede9fe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  strategyRankText: {
    color: '#7c3aed',
    fontSize: 11,
    fontWeight: '800',
  },
  strategyLoanName: {
    fontSize: 13,
    fontWeight: '700',
  },
  strategyRemainingText: {
    fontSize: 11,
  },
  strategyEmiBadge: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  strategyEmiText: {
    fontSize: 11,
    fontWeight: '700',
  },

  /* Empty State */
  emptyCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 4,
  },
  emptySub: {
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 6,
  },

  /* 7. MODAL SHEET */
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalBackdropPressable: {
    flex: 1,
  },
  modalSheet: {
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
    maxHeight: '88%',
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
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.15)',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  modalSub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
  },
  modalCloseBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSection: {
    gap: 6,
    marginBottom: 8,
  },
  modalFieldLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  lenderChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  lenderSelectChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  lenderSelectChipText: {
    fontSize: 11.5,
  },
  twoColsRow: {
    flexDirection: 'row',
    gap: 10,
  },
});
