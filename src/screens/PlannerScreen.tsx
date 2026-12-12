import { Deferred } from '../components/Deferred';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { TouchableOpacity } from '../components/Touchable';
import { KeyboardAvoidingView } from '../components/KeyboardAvoidingView';
import { Button, Card, ChipRow, DatePickerField, Empty, Field, money } from '../components/UI';
import { BillCalendarEvent, CreditCard, FinanceInsight, HisabPatch, HisabState, SavingsGoal } from '../types';
import { useAppTheme } from '../theme/appTheme';
import { AppIcon } from '../components/AppIcon';
import { useHisabAction } from '../navigation/HisabAppContext';
import { useSheetBottomPadding } from '../components/useSheetBottomPadding';
import { minimumDue } from '../utils/cardDues';
import { shortMonth } from '../utils/fastFormat';
import { styles } from './PlannerScreen.styles';
import { CardsSection } from './planner/CardsSection';
import { GoalsSection } from './planner/GoalsSection';
import { RecurringSection } from './planner/RecurringSection';

type PlannerSection = 'calendar' | 'goals' | 'recurring' | 'cards' | 'split';

export const PlannerScreen = React.memo(function PlannerScreen({
  state,
  currentMonth,
  form,
  setForm,
  shiftMonth,
  generateRecurringForMonth,
  addRecurring,
  toggleRecurring,
  removeRecurring,
  toggleRecurringAutoAdd = () => undefined,
  getCreditCardSpend,
  insights = [],
  events = [],
  addCreditCard = () => undefined,
  removeCreditCard = () => undefined,
  recordCardPayment = () => undefined,
  getCardDues = () => 0,
  addGoal = () => undefined,
  removeGoal = () => undefined,
  contributeGoal = () => undefined,
  addSplitExpense = () => undefined,
  patch,
}: {
  state: HisabState;
  currentMonth: string;
  form: any;
  setForm: (form: any) => void;
  shiftMonth: (direction: number) => void;
  generateRecurringForMonth: () => void;
  addRecurring: () => void;
  toggleRecurring: (id: string) => void;
  removeRecurring: (id: string) => void;
  toggleRecurringAutoAdd?: (id: string) => void;
  getCreditCardSpend: (cardId: string) => number;
  insights?: FinanceInsight[];
  events?: BillCalendarEvent[];
  addCreditCard?: () => void;
  removeCreditCard?: (id: string) => void;
  recordCardPayment?: (card: CreditCard, amount?: number) => void;
  getCardDues?: (cardId: string) => number;
  addGoal?: () => void;
  removeGoal?: (id: string) => void;
  contributeGoal?: (goal: SavingsGoal) => void;
  addSplitExpense?: () => void;
  /** Saves edits to goals, recurring payments and cards. */
  patch?: HisabPatch;
}) {
  const theme = useAppTheme();
  const sheetBottomPadding = useSheetBottomPadding();
  const setActiveModalOpen = useHisabAction('setActiveModalOpen');
  const [activeSection, setActiveSection] = useState<PlannerSection>('calendar');
  const [goalModalVisible, setGoalModalVisible] = useState(false);
  const [recModalVisible, setRecModalVisible] = useState(false);
  // Card bill payment sheet: full dues, minimum due, or any amount
  const [payCard, setPayCard] = useState<CreditCard | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [cardModalVisible, setCardModalVisible] = useState(false);

  React.useEffect(() => {
    setActiveModalOpen(goalModalVisible || recModalVisible || cardModalVisible);
    return () => {
      setActiveModalOpen(false);
    };
  }, [goalModalVisible, recModalVisible, cardModalVisible, setActiveModalOpen]);

  // Metrics calculations
  const totalDuesThisMonth = useMemo(() => {
    return events.filter(e => e.status !== 'paid').reduce((sum, e) => sum + e.amount, 0);
  }, [events]);

  const totalMonthlyRecurring = useMemo(() => {
    return state.recurringRules.filter(r => r.active).reduce((sum, r) => sum + r.amount, 0);
  }, [state.recurringRules]);

  const totalGoalsTarget = useMemo(() => {
    return state.savingsGoals.reduce((sum, g) => sum + g.targetAmount, 0);
  }, [state.savingsGoals]);

  const totalGoalsSaved = useMemo(() => {
    return state.savingsGoals.reduce((sum, g) => sum + g.currentAmount, 0);
  }, [state.savingsGoals]);

  const totalCardOutstanding = useMemo(() => {
    return state.creditCards.reduce((sum, c) => sum + getCardDues(c.id), 0);
  }, [state.creditCards, state.transactions, getCardDues]);

  const pendingEventsCount = events.filter(e => e.status !== 'paid').length;
  const activeGoalsCount = state.savingsGoals.filter(g => g.status === 'active').length;
  const activeRecCount = state.recurringRules.filter(r => r.active).length;
  const goalsProgressPct = totalGoalsTarget > 0 ? Math.min(100, Math.round((totalGoalsSaved / totalGoalsTarget) * 100)) : 0;

  // Editing: the add forms open filled in with the item, and saving updates it instead of adding.
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const num = (v: unknown) => Number(String(v ?? '').replace(/[^0-9.]/g, '')) || 0;
  const GOAL_FIELDS = { goalName: '', goalTarget: '', goalCurrent: '', goalMonthly: '', goalDate: '' };
  const REC_FIELDS = { recTitle: '', recAmount: '', recDay: '', recCategory: '' };
  const CARD_FIELDS = { cardName: '', cardBank: '', cardLimit: '', cardOutstanding: '', cardStatement: '', cardDue: '' };

  const openEditGoal = (goal: SavingsGoal) => {
    setEditingGoalId(goal.id);
    setForm({
      ...form,
      goalName: goal.name,
      goalTarget: String(goal.targetAmount || ''),
      goalCurrent: String(goal.currentAmount || ''),
      goalMonthly: goal.monthlyContribution ? String(goal.monthlyContribution) : '',
      goalDate: goal.targetDate || '',
    });
    setGoalModalVisible(true);
  };
  const openEditRule = (rule: HisabState['recurringRules'][number]) => {
    setEditingRuleId(rule.id);
    setForm({ ...form, recTitle: rule.title, recAmount: String(rule.amount || ''), recDay: String(rule.dayOfMonth || ''), recCategory: rule.category || '' });
    setRecModalVisible(true);
  };
  const openEditCard = (card: CreditCard) => {
    setEditingCardId(card.id);
    setForm({
      ...form,
      cardName: card.name,
      cardBank: card.bank || '',
      cardLimit: card.limit ? String(card.limit) : '',
      cardOutstanding: String(getCardDues(card.id) || ''),
      cardStatement: card.statementDay ? String(card.statementDay) : '',
      cardDue: card.dueDay ? String(card.dueDay) : '',
    });
    setCardModalVisible(true);
  };
  const closeGoalModal = () => {
    setGoalModalVisible(false);
    if (editingGoalId) { setEditingGoalId(null); setForm({ ...form, ...GOAL_FIELDS }); }
  };
  const closeRecModal = () => {
    setRecModalVisible(false);
    if (editingRuleId) { setEditingRuleId(null); setForm({ ...form, ...REC_FIELDS }); }
  };
  const closeCardModal = () => {
    setCardModalVisible(false);
    if (editingCardId) { setEditingCardId(null); setForm({ ...form, ...CARD_FIELDS }); }
  };

  const handleAddGoal = () => {
    if (!form.goalName || !num(form.goalTarget)) {
      Alert.alert('Missing details', 'Please enter a goal name and target amount.');
      return;
    }
    if (editingGoalId && patch) {
      const targetAmount = num(form.goalTarget);
      const currentAmount = Math.min(targetAmount, num(form.goalCurrent));
      patch(current => ({
        savingsGoals: current.savingsGoals.map(g => (g.id !== editingGoalId ? g : {
          ...g,
          name: form.goalName.trim(),
          targetAmount,
          currentAmount,
          monthlyContribution: num(form.goalMonthly),
          targetDate: form.goalDate || '',
          status: currentAmount >= targetAmount ? 'completed' : 'active',
        })),
      }));
      setEditingGoalId(null);
      setForm({ ...form, ...GOAL_FIELDS });
    } else {
      addGoal();
    }
    setGoalModalVisible(false);
  };

  const handleAddRecurring = () => {
    if (!form.recTitle || !num(form.recAmount)) {
      Alert.alert('Missing details', 'Please enter a payment name and amount.');
      return;
    }
    if (editingRuleId && patch) {
      patch(current => ({
        recurringRules: current.recurringRules.map(r => (r.id !== editingRuleId ? r : {
          ...r,
          title: form.recTitle.trim(),
          amount: num(form.recAmount),
          dayOfMonth: Math.min(31, Math.max(1, Math.round(num(form.recDay) || r.dayOfMonth || 1))),
          category: form.recCategory || r.category,
        })),
      }));
      setEditingRuleId(null);
      setForm({ ...form, ...REC_FIELDS });
    } else {
      addRecurring();
    }
    setRecModalVisible(false);
  };

  const handleAddCard = () => {
    if (!form.cardName || (!editingCardId && !num(form.cardLimit))) {
      Alert.alert('Missing details', 'Please enter card name and credit limit.');
      return;
    }
    if (editingCardId && patch) {
      // Dues entered here replace what the card owes now; spends already recorded stay as they are.
      const duesNow = getCardDues(editingCardId);
      const entered = form.cardOutstanding === '' ? duesNow : num(form.cardOutstanding);
      patch(current => ({
        creditCards: current.creditCards.map(c => (c.id !== editingCardId ? c : {
          ...c,
          name: form.cardName.trim(),
          bank: form.cardBank || '',
          limit: num(form.cardLimit),
          ...(() => {
            const statementDay = Math.min(31, Math.max(1, Math.round(num(form.cardStatement) || c.statementDay || 15)));
            const dueDay = Math.min(31, Math.max(1, Math.round(num(form.cardDue) || c.dueDay || 5)));
            // New bill dates: count the card's unpaid bill period again from them.
            const moved = statementDay !== c.statementDay || dueDay !== c.dueDay;
            return { statementDay, dueDay, ...(moved ? { billCycleSet: false } : {}) };
          })(),
          currentOutstanding: Math.max(0, (c.currentOutstanding || 0) + entered - duesNow),
        })),
      }));
      setEditingCardId(null);
      setForm({ ...form, ...CARD_FIELDS });
    } else {
      addCreditCard();
    }
    setCardModalVisible(false);
  };

  // Live split calculator helpers
  const splitAmount = Number(String(form.splitAmount || '').replace(/[^0-9.]/g, '')) || 0;
  const splitPeopleList = String(form.splitPeople || '')
    .split(',')
    .map(p => p.trim())
    .filter(Boolean);
  const totalSplitCount = splitPeopleList.length + 1;
  const perPersonShare = splitAmount > 0 && totalSplitCount > 0 ? Math.round((splitAmount / totalSplitCount) * 100) / 100 : 0;

  return (
    <View style={styles.screen}>
      {/* ========================================================================= */}
      {/* 1. HERO CARD */}
      {/* ========================================================================= */}
      <View style={[styles.heroCard, { backgroundColor: theme.hero, borderColor: theme.heroBorder }]}>
        <View style={styles.heroTopRow}>
          <View style={[styles.heroIconBox, { backgroundColor: 'rgba(99, 102, 241, 0.3)', borderColor: '#818cf8' }]}>
            <AppIcon name="planner" size={24} color="#a5b4fc" />
          </View>
          <View style={styles.heroCopy}>
            <View style={styles.heroKickerRow}>
              <Text style={styles.heroKicker}>FINANCIAL PLANNER & GOALS</Text>
              <View style={styles.monthBadge}>
                <Text style={styles.monthBadgeText}>{currentMonth}</Text>
              </View>
            </View>
            <Text style={styles.heroMainAmount} numberOfLines={1} adjustsFontSizeToFit>
              {money(totalDuesThisMonth, state.currency)}
            </Text>
            <Text style={styles.heroSubText} numberOfLines={1}>
              {pendingEventsCount} EMI dues pending • {activeGoalsCount} active goals
            </Text>
          </View>
        </View>

        {/* Goals Progress Bar */}
        <View style={styles.heroTrackWrap}>
          <View style={styles.heroTrackHeader}>
            <Text style={styles.heroTrackLabel}>Savings Goals Milestone</Text>
            <Text style={styles.heroTrackVal}>{goalsProgressPct}%</Text>
          </View>
          <View style={styles.heroTrackBg}>
            <View style={[styles.heroTrackFill, { width: `${goalsProgressPct}%`, backgroundColor: '#818cf8' }]} />
          </View>
        </View>

        <View style={styles.heroFooter}>
          <Text style={styles.heroFooterText}>
            Saved: <Text style={{ color: '#ffffff', fontWeight: '900' }}>{money(totalGoalsSaved, state.currency)}</Text> of {money(totalGoalsTarget, state.currency)}
          </Text>
        </View>
      </View>

      {/* ========================================================================= */}
      {/* 2. TOP 3 KPI STAT CARDS */}
      {/* ========================================================================= */}
      <View style={styles.kpiRow}>
        <View style={[styles.kpiCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={[styles.kpiIconBox, { backgroundColor: theme.dangerSoft }]}>
            <AppIcon name="emi" size={14} color={theme.danger} />
          </View>
          <Text style={[styles.kpiValue, { color: theme.danger }]} numberOfLines={1} adjustsFontSizeToFit>
            {money(totalDuesThisMonth, state.currency)}
          </Text>
          <Text style={[styles.kpiLabel, { color: theme.muted }]} numberOfLines={1}>
            Monthly Dues
          </Text>
        </View>

        <View style={[styles.kpiCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={[styles.kpiIconBox, { backgroundColor: theme.successSoft }]}>
            <AppIcon name="planner" size={14} color={theme.success} />
          </View>
          <Text style={[styles.kpiValue, { color: theme.success }]} numberOfLines={1} adjustsFontSizeToFit>
            {money(totalGoalsSaved, state.currency)}
          </Text>
          <Text style={[styles.kpiLabel, { color: theme.muted }]} numberOfLines={1}>
            Goals Saved
          </Text>
        </View>

        <View style={[styles.kpiCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={[styles.kpiIconBox, { backgroundColor: theme.primarySoft }]}>
            <AppIcon name="bills" size={14} color={theme.primary} />
          </View>
          <Text style={[styles.kpiValue, { color: theme.text }]} numberOfLines={1} adjustsFontSizeToFit>
            {money(totalMonthlyRecurring, state.currency)}
          </Text>
          <Text style={[styles.kpiLabel, { color: theme.muted }]} numberOfLines={1}>
            Recurring
          </Text>
        </View>
      </View>

      {/* ========================================================================= */}
      {/* 3. SEGMENTED SUBTABS */}
      {/* ========================================================================= */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.subtabScroll}
        style={styles.subtabContainer}
      >
        <TouchableOpacity
          onPress={() => setActiveSection('calendar')}
          style={[
            styles.subtabPill,
            activeSection === 'calendar'
              ? [styles.subtabPillActive, { backgroundColor: theme.primary, borderColor: theme.primary }]
              : { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
          activeOpacity={0.8}
        >
          <Text style={[styles.subtabText, { color: activeSection === 'calendar' ? '#ffffff' : theme.muted }]}>
            EMI Calendar ({events.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveSection('goals')}
          style={[
            styles.subtabPill,
            activeSection === 'goals'
              ? [styles.subtabPillActive, { backgroundColor: theme.primary, borderColor: theme.primary }]
              : { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
          activeOpacity={0.8}
        >
          <Text style={[styles.subtabText, { color: activeSection === 'goals' ? '#ffffff' : theme.muted }]}>
            Goals ({state.savingsGoals.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveSection('recurring')}
          style={[
            styles.subtabPill,
            activeSection === 'recurring'
              ? [styles.subtabPillActive, { backgroundColor: theme.primary, borderColor: theme.primary }]
              : { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
          activeOpacity={0.8}
        >
          <Text style={[styles.subtabText, { color: activeSection === 'recurring' ? '#ffffff' : theme.muted }]}>
            Recurring ({activeRecCount})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveSection('cards')}
          style={[
            styles.subtabPill,
            activeSection === 'cards'
              ? [styles.subtabPillActive, { backgroundColor: theme.primary, borderColor: theme.primary }]
              : { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
          activeOpacity={0.8}
        >
          <Text style={[styles.subtabText, { color: activeSection === 'cards' ? '#ffffff' : theme.muted }]}>
            Cards ({state.creditCards.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveSection('split')}
          style={[
            styles.subtabPill,
            activeSection === 'split'
              ? [styles.subtabPillActive, { backgroundColor: theme.primary, borderColor: theme.primary }]
              : { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
          activeOpacity={0.8}
        >
          <Text style={[styles.subtabText, { color: activeSection === 'split' ? '#ffffff' : theme.muted }]}>
            Split Bill
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* ========================================================================= */}
      {/* 4. SUBTAB SECTIONS */}
      {/* ========================================================================= */}

      {/* Lists draw a frame after the page opens, so opening it is instant. */}
      <Deferred minHeight={320}>
      {/* --- SECTION 1: EMI CALENDAR --- */}
      {activeSection === 'calendar' && (
        <View style={styles.sectionContainer}>
          {/* Month Navigator */}
          <View style={[styles.monthNavRow, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <TouchableOpacity onPress={() => shiftMonth(-1)} style={[styles.navBtn, { backgroundColor: theme.surfaceAlt }]} activeOpacity={0.7}>
              <AppIcon name="chevron-left" size={16} color={theme.text} />
            </TouchableOpacity>
            <View style={styles.navCenter}>
              <Text style={[styles.navMonthTitle, { color: theme.text }]}>{currentMonth}</Text>
              <Text style={[styles.navMonthSub, { color: theme.muted }]}>
                {events.length} {events.length === 1 ? 'EMI scheduled' : 'EMIs scheduled'}
              </Text>
            </View>
            <TouchableOpacity onPress={() => shiftMonth(1)} style={[styles.navBtn, { backgroundColor: theme.surfaceAlt }]} activeOpacity={0.7}>
              <AppIcon name="chevron-right" size={16} color={theme.text} />
            </TouchableOpacity>
          </View>

          {/* Events List */}
          <View style={styles.listContainer}>
            {events.length ? (
              events.map(event => {
                const isPaid = event.status === 'paid';
                const isPending = event.status === 'pending';
                const statusBg = isPaid ? theme.successSoft : isPending ? theme.warningSoft : theme.dangerSoft;
                const statusColor = isPaid ? theme.success : isPending ? theme.warning : theme.danger;

                const dayNum = event.date.split('-')[2] || '01';
                const monthName = shortMonth(event.date).toUpperCase();

                return (
                  <View key={`${event.id}-${event.title}-${event.date}`} style={[styles.eventCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                    {/* Date Block */}
                    <View style={[styles.dateBlock, { backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft }]}>
                      <Text style={[styles.dateBlockDay, { color: theme.text }]}>{dayNum}</Text>
                      <Text style={[styles.dateBlockMonth, { color: theme.primary }]}>{monthName}</Text>
                    </View>

                    {/* EMI Info */}
                    <View style={styles.eventMain}>
                      <Text style={[styles.eventTitle, { color: theme.text }]} numberOfLines={1}>
                        {event.title}
                      </Text>
                      <View style={styles.eventTagRow}>
                        <View style={[styles.miniTag, { backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft }]}>
                          <AppIcon name="loans" size={10} color={theme.primary} />
                          <Text style={[styles.miniTagText, { color: theme.muted }]}>MONTHLY EMI</Text>
                        </View>
                      </View>
                    </View>

                    {/* Amount & Status */}
                    <View style={styles.eventRight}>
                      <Text style={[styles.eventAmount, { color: theme.text }]}>{money(event.amount, state.currency)}</Text>
                      <View style={[styles.statusBadge, { backgroundColor: statusBg }]}>
                        <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
                        <Text style={[styles.statusBadgeText, { color: statusColor }]}>{event.status.toUpperCase()}</Text>
                      </View>
                    </View>
                  </View>
                );
              })
            ) : (
              <View style={[styles.emptyCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <View style={[styles.emptyIconCircle, { backgroundColor: theme.primarySoft }]}>
                  <AppIcon name="loans" size={26} color={theme.primary} />
                </View>
                <Text style={[styles.emptyTitle, { color: theme.text }]}>No Loan EMIs Scheduled</Text>
                <Empty text="No active loan EMIs due for this month." />
              </View>
            )}
          </View>
        </View>
      )}

      {/* --- SECTION 2: SAVINGS GOALS --- */}
      {activeSection === 'goals' && (
        <GoalsSection theme={theme} state={state} activeGoalsCount={activeGoalsCount} totalGoalsSaved={totalGoalsSaved} setGoalModalVisible={setGoalModalVisible} contributeGoal={contributeGoal} patch={patch} openEditGoal={openEditGoal} removeGoal={removeGoal} />
      )}

      {/* --- SECTION 3: RECURRING RULES --- */}
      {activeSection === 'recurring' && (
        <RecurringSection theme={theme} state={state} activeRecCount={activeRecCount} setRecModalVisible={setRecModalVisible} toggleRecurring={toggleRecurring} toggleRecurringAutoAdd={toggleRecurringAutoAdd} patch={patch} openEditRule={openEditRule} removeRecurring={removeRecurring} />
      )}

      {/* --- SECTION 4: CREDIT CARDS --- */}
      {activeSection === 'cards' && (
        <CardsSection theme={theme} state={state} totalCardOutstanding={totalCardOutstanding} setCardModalVisible={setCardModalVisible} getCreditCardSpend={getCreditCardSpend} getCardDues={getCardDues} setPayCard={setPayCard} setPayAmount={setPayAmount} patch={patch} openEditCard={openEditCard} removeCreditCard={removeCreditCard} />
      )}

      {/* --- SECTION 5: SPLIT BILL --- */}
      {activeSection === 'split' && (
        <View style={styles.sectionContainer}>
          <Card
            title="Split Bill Calculator"
            subtitle="Divide shared bills & automatically record udhar dues"
          >
            <Field
              label="Expense Title"
              value={form.splitTitle || ''}
              onChangeText={v => setForm({ ...form, splitTitle: v })}
              placeholder="e.g. Dinner party, Goa trip stay"
            />
            <Field
              label="Total Bill Amount"
              value={form.splitAmount || ''}
              onChangeText={v => setForm({ ...form, splitAmount: v })}
              placeholder="Total amount in ₹"
              keyboardType="numeric"
            />
            <Field
              label="Friends (Comma separated)"
              value={form.splitPeople || ''}
              onChangeText={v => setForm({ ...form, splitPeople: v })}
              placeholder="e.g. Rahul, Amit, Priya"
            />

            <View style={styles.formRow2}>
              <DatePickerField
                label="Date"
                value={form.splitDate || ''}
                placeholder="Select date"
                onChange={v => setForm({ ...form, splitDate: v })}
              />
              <Field
                label="Category"
                value={form.splitCategory || 'Food'}
                onChangeText={v => setForm({ ...form, splitCategory: v })}
                placeholder="Food / Travel"
              />
            </View>

            <View style={{ gap: 6, marginVertical: 6 }}>
              <Text style={{ fontSize: 10.5, fontWeight: '800', letterSpacing: 0.6, color: theme.muted }}>
                PAYMENT METHOD
              </Text>
              <ChipRow
                items={['UPI', 'Cash', 'Credit Card', 'NetBanking']}
                value={form.splitPayment || 'UPI'}
                setValue={v => setForm({ ...form, splitPayment: v })}
              />
            </View>

            {/* Live Preview */}
            {splitAmount > 0 && splitPeopleList.length > 0 ? (
              <View style={[styles.splitPreviewCard, { backgroundColor: theme.surfaceAlt, borderColor: theme.primary }]}>
                <View style={styles.splitPreviewHeader}>
                  <AppIcon name="shopping" size={16} color={theme.primary} />
                  <Text style={[styles.splitPreviewTitle, { color: theme.text }]}>Split Breakdown</Text>
                </View>
                <Text style={[styles.splitPreviewText, { color: theme.muted }]}>
                  {money(splitAmount, state.currency)} split between {totalSplitCount} people (You + {splitPeopleList.length} friends):
                </Text>
                <Text style={[styles.splitShareAmount, { color: theme.success }]}>
                  {money(perPersonShare, state.currency)} / person
                </Text>
                <Text style={[styles.splitPreviewFoot, { color: theme.subtle }]}>
                  Creates 1 expense of {money(splitAmount, state.currency)} and {splitPeopleList.length} udhar records.
                </Text>
              </View>
            ) : null}

            <View style={{ marginTop: 8 }}>
              <Button label="🍕 Create Split Expense & Record Udhar" onPress={addSplitExpense} />
            </View>
          </Card>
        </View>
      )}

      </Deferred>
      {/* ========================================================================= */}
      {/* MODALS */}
      {/* ========================================================================= */}

      {/* Add Goal Modal */}
      <Modal visible={goalModalVisible} transparent statusBarTranslucent navigationBarTranslucent animationType="slide" onRequestClose={closeGoalModal}>
        <KeyboardAvoidingView
          behavior="padding"
          keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}
          style={styles.modalRoot}
        >
          <Pressable style={styles.modalBackdrop} onPress={() => setGoalModalVisible(false)} />
          <View style={[styles.modalSheet, { paddingBottom: sheetBottomPadding, backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={[styles.modalHandle, { backgroundColor: theme.border }]} />
            <View style={styles.modalHead}>
              <View>
                <Text style={[styles.modalTitle, { color: theme.text }]}>{editingGoalId ? 'Edit Savings Goal' : 'New Savings Goal'}</Text>
                <Text style={[styles.modalSub, { color: theme.muted }]}>Define milestone target & timeline</Text>
              </View>
              <TouchableOpacity
                onPress={() => setGoalModalVisible(false)}
                activeOpacity={0.8}
                style={[styles.modalClose, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
              >
                <AppIcon name="close" size={14} color={theme.text} />
              </TouchableOpacity>
            </View>
            <ScrollView
              style={{ flexShrink: 1 }}
              contentContainerStyle={styles.modalContent}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              showsVerticalScrollIndicator={false}
            >
              <Field
                label="Goal Name"
                value={form.goalName || ''}
                onChangeText={v => setForm({ ...form, goalName: v })}
                placeholder="e.g. Emergency Fund, New Bike"
              />
              <View style={styles.formRow2}>
                <Field
                  label="Target Amount"
                  value={form.goalTarget || ''}
                  onChangeText={v => setForm({ ...form, goalTarget: v })}
                  placeholder="Target ₹"
                  keyboardType="numeric"
                />
                <Field
                  label="Saved So Far"
                  value={form.goalCurrent || ''}
                  onChangeText={v => setForm({ ...form, goalCurrent: v })}
                  placeholder="Current ₹"
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.formRow2}>
                <Field
                  label="Monthly Contribution"
                  value={form.goalMonthly || ''}
                  onChangeText={v => setForm({ ...form, goalMonthly: v })}
                  placeholder="Monthly ₹"
                  keyboardType="numeric"
                />
                <DatePickerField
                  label="Target Date"
                  value={form.goalDate || ''}
                  placeholder="Select date"
                  onChange={v => setForm({ ...form, goalDate: v })}
                />
              </View>
              <View style={{ marginTop: 10 }}>
                <Button label={editingGoalId ? 'Save Changes' : 'Save Goal'} icon={editingGoalId ? 'check' : 'plus'} onPress={handleAddGoal} />
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Add Recurring Modal */}
      <Modal visible={recModalVisible} transparent statusBarTranslucent navigationBarTranslucent animationType="slide" onRequestClose={closeRecModal}>
        <KeyboardAvoidingView
          behavior="padding"
          keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}
          style={styles.modalRoot}
        >
          <Pressable style={styles.modalBackdrop} onPress={() => setRecModalVisible(false)} />
          <View style={[styles.modalSheet, { paddingBottom: sheetBottomPadding, backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={[styles.modalHandle, { backgroundColor: theme.border }]} />
            <View style={styles.modalHead}>
              <View>
                <Text style={[styles.modalTitle, { color: theme.text }]}>{editingRuleId ? 'Edit Recurring Payment' : 'Add Recurring Rule'}</Text>
                <Text style={[styles.modalSub, { color: theme.muted }]}>Set up auto-repeat bill or subscription</Text>
              </View>
              <TouchableOpacity
                onPress={() => setRecModalVisible(false)}
                activeOpacity={0.8}
                style={[styles.modalClose, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
              >
                <AppIcon name="close" size={14} color={theme.text} />
              </TouchableOpacity>
            </View>
            <ScrollView
              style={{ flexShrink: 1 }}
              contentContainerStyle={styles.modalContent}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              showsVerticalScrollIndicator={false}
            >
              <Field
                label="Subscription / Bill Name"
                value={form.recTitle || ''}
                onChangeText={v => setForm({ ...form, recTitle: v })}
                placeholder="e.g. Netflix, Broadband, Gym"
              />
              <Field
                label="Amount"
                value={form.recAmount || ''}
                onChangeText={v => setForm({ ...form, recAmount: v })}
                placeholder="Amount in ₹"
                keyboardType="numeric"
              />
              <View style={styles.formRow2}>
                <Field
                  label="Day of Month (1-31)"
                  value={form.recDay || ''}
                  onChangeText={v => setForm({ ...form, recDay: v })}
                  placeholder="e.g. 5"
                  keyboardType="numeric"
                />
                <Field
                  label="Category"
                  value={form.recCategory || ''}
                  onChangeText={v => setForm({ ...form, recCategory: v })}
                  placeholder="Bills / Entertainment"
                />
              </View>
              <View style={{ marginTop: 10 }}>
                <Button label={editingRuleId ? 'Save Changes' : 'Save Recurring Rule'} icon={editingRuleId ? 'check' : 'plus'} onPress={handleAddRecurring} />
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Add Credit Card Modal */}
      <Modal visible={!!payCard} transparent statusBarTranslucent navigationBarTranslucent animationType="slide" onRequestClose={() => setPayCard(null)}>
        <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0} style={styles.modalRoot}>
          <Pressable style={styles.modalBackdrop} onPress={() => setPayCard(null)} />
          {payCard ? (() => {
            const dues = getCardDues(payCard.id);
            const minDue = minimumDue(dues);
            const amt = Number(payAmount.replace(/[^0-9.]/g, '')) || 0;
            return (
              <View style={[styles.modalSheet, { paddingBottom: sheetBottomPadding, backgroundColor: theme.surface, borderColor: theme.border }]}>
                <View style={[styles.modalHandle, { backgroundColor: theme.border }]} />
                <View style={styles.modalHead}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.modalTitle, { color: theme.text }]}>Pay {payCard.name}</Text>
                    <Text style={[styles.modalSub, { color: theme.muted }]}>
                      {money(dues, state.currency)} due · paid from your bank balance, not counted as new spending
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => setPayCard(null)} activeOpacity={0.8} style={[styles.modalClose, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
                    <AppIcon name="close" size={14} color={theme.text} />
                  </TouchableOpacity>
                </View>
                <View style={styles.modalContent}>
                  <View style={styles.payChips}>
                    {[
                      { label: 'Full due', value: dues },
                      { label: 'Minimum due', value: minDue },
                    ].map(opt => {
                      const on = Math.round(amt) === Math.round(opt.value);
                      return (
                        <TouchableOpacity
                          key={opt.label}
                          onPress={() => setPayAmount(String(Math.round(opt.value)))}
                          style={[styles.payChip, { backgroundColor: on ? theme.primarySoft : theme.surfaceAlt, borderColor: on ? theme.primary : theme.borderSoft }]}
                          activeOpacity={0.8}
                        >
                          <Text style={[styles.payChipLabel, { color: theme.muted }]}>{opt.label}</Text>
                          <Text style={[styles.payChipValue, { color: theme.text }]}>{money(opt.value, state.currency)}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <Field label="Amount to pay" value={payAmount} onChangeText={setPayAmount} placeholder="Any amount" keyboardType="numeric" />
                  {amt > 0 && amt < dues ? (
                    <Text style={[styles.payNote, { color: theme.warning }]}>
                      {money(dues - amt, state.currency)} will still be due. Interest may apply on what is left.
                    </Text>
                  ) : null}
                  <View style={{ marginTop: 12 }}>
                    <Button
                      label={amt > 0 ? `Pay ${money(amt, state.currency)}` : 'Enter an amount'}
                      icon="check"
                      onPress={() => {
                        if (!(amt > 0)) return;
                        recordCardPayment(payCard, amt);
                        setPayCard(null);
                      }}
                    />
                  </View>
                </View>
              </View>
            );
          })() : null}
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={cardModalVisible} transparent statusBarTranslucent navigationBarTranslucent animationType="slide" onRequestClose={closeCardModal}>
        <KeyboardAvoidingView
          behavior="padding"
          keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}
          style={styles.modalRoot}
        >
          <Pressable style={styles.modalBackdrop} onPress={() => setCardModalVisible(false)} />
          <View style={[styles.modalSheet, { paddingBottom: sheetBottomPadding, backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={[styles.modalHandle, { backgroundColor: theme.border }]} />
            <View style={styles.modalHead}>
              <View>
                <Text style={[styles.modalTitle, { color: theme.text }]}>{editingCardId ? 'Edit Credit Card' : 'Add Credit Card'}</Text>
                <Text style={[styles.modalSub, { color: theme.muted }]}>Track credit limit, balance & due dates</Text>
              </View>
              <TouchableOpacity
                onPress={() => setCardModalVisible(false)}
                activeOpacity={0.8}
                style={[styles.modalClose, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
              >
                <AppIcon name="close" size={14} color={theme.text} />
              </TouchableOpacity>
            </View>
            <ScrollView
              style={{ flexShrink: 1 }}
              contentContainerStyle={styles.modalContent}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              showsVerticalScrollIndicator={false}
            >
              <Field
                label="Card Name"
                value={form.cardName || ''}
                onChangeText={v => setForm({ ...form, cardName: v })}
                placeholder="e.g. Regalia Gold, Amazon Pay ICICI"
              />
              <View style={styles.formRow2}>
                <Field
                  label="Bank Name"
                  value={form.cardBank || ''}
                  onChangeText={v => setForm({ ...form, cardBank: v })}
                  placeholder="HDFC / SBI / ICICI"
                />
                <Field
                  label="Total Credit Limit"
                  value={form.cardLimit || ''}
                  onChangeText={v => setForm({ ...form, cardLimit: v })}
                  placeholder="Limit in ₹"
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.formRow2}>
                <Field
                  label={editingCardId ? 'Due right now' : 'Current Outstanding'}
                  value={form.cardOutstanding || ''}
                  onChangeText={v => setForm({ ...form, cardOutstanding: v })}
                  placeholder="Outstanding ₹"
                  keyboardType="numeric"
                />
                <Field
                  label="Bill date (day)"
                  value={form.cardStatement || ''}
                  onChangeText={v => setForm({ ...form, cardStatement: v })}
                  placeholder="e.g. 15"
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.formRow2}>
                <Field
                  label="Due date (day)"
                  value={form.cardDue || ''}
                  onChangeText={v => setForm({ ...form, cardDue: v })}
                  placeholder="e.g. 5"
                  keyboardType="numeric"
                />
                <View style={{ flex: 1 }} />
              </View>
              <View style={{ marginTop: 10 }}>
                <Button label={editingCardId ? 'Save Changes' : 'Save Credit Card'} icon={editingCardId ? 'check' : 'plus'} onPress={handleAddCard} />
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
});
