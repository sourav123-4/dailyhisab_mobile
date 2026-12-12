import { useEffect, useRef, useState } from 'react';
import { Linking } from 'react-native';
import { HisabState, Investment } from '../../types';
import { onReminderTapped, syncDueReminders } from '../../services/dueReminders';
import { dueRecurringEntries } from '../../utils/recurringAuto';
import { budgetCrossings } from '../../utils/budgetAlerts';
import { depositInfo } from '../../utils/depositMath';
import { catchUpCardBills, startCardTracking } from '../../utils/cardDues';
import { useTodayISO } from '../../hooks/useTodayISO';
import { parseQuickAction, QuickAction } from '../../utils/quickActions';
import { useAppMode } from '../AppModeContext';
import { formatMoney } from '../../utils/money';
import { uid, whenIdle, money } from './helpers';
import type { Stage8 } from './hisab';

export function useHisabEffects(h: Stage8) {
  const { addTransactions, askWhichCard, cloudHydrated, isLocked, loaded, localOnly, openTab, patch, resetVoiceState, setManual, setPhonePeModalOpen, setVoiceModalOpen, shouldShowAuthGate, showToast, state, user, waitingForCloud } = h;
  // Phone reminders for EMIs, SIPs, card bills, recurring bills and Udhar. Debounced and run after
  // the UI settles; the planner skips rescheduling when nothing relevant changed.
  useEffect(() => {
    if (!loaded) return;
    const timer = setTimeout(() => {
      whenIdle(() => syncDueReminders(state));
    }, 1500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, state.loans, state.investments, state.creditCards, state.recurringRules, state.debts, state.transactions, state.currency]);

  useEffect(() => onReminderTapped(openTab), [openTab]);

  const todayISO = useTodayISO();

  // Cards saved before dues were a running balance start one today, carrying over what was due.
  useEffect(() => {
    // Wait for the cloud copy, so earlier entries are here before cards are caught up.
    if (!loaded || waitingForCloud) return;
    const started = startCardTracking(state.creditCards || [], state.transactions, todayISO);
    const cards = started || state.creditCards || [];
    // Once per card: set its bill dates and count earlier spends of the bill that is not due yet.
    const caught = catchUpCardBills(cards, state.transactions, todayISO, uid);
    if (!caught) {
      if (started) patch({ creditCards: started });
      return;
    }
    const changed = new Map(caught.changed.map(tx => [tx.id, tx]));
    patch(current => ({
      creditCards: caught.cards,
      transactions: changed.size ? current.transactions.map(tx => changed.get(tx.id) || tx) : current.transactions,
    }));
    const added = Object.entries(caught.added);
    if (added.length) {
      const total = added.reduce((t, [, v]) => t + v, 0);
      const names = added.map(([id]) => caught.cards.find(c => c.id === id)?.name).filter(Boolean).join(', ');
      setTimeout(() => showToast({
        title: 'Card bills updated',
        message: `${money(total, state.currency)} of earlier card spends now counts in ${names} dues, not as money gone from your bank.`,
        type: 'info',
        duration: 5000,
      }), 1500);
    }
    if (caught.ask.length) setTimeout(() => askWhichCard(caught.ask), 2500);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, waitingForCloud, state.creditCards]);

  // FD / RD values grow with interest: once a day, set each one's value to today's value (and mark
  // it matured on its maturity date), so totals, the home screen and reports include the interest.
  useEffect(() => {
    if (!loaded) return;
    const updates = new Map<string, Partial<Investment>>();
    for (const inv of state.investments || []) {
      const info = depositInfo(inv, todayISO);
      if (!info) continue;
      const change: Partial<Investment> = {};
      if (Math.abs((Number(inv.currentValue) || 0) - info.valueToday) >= 1) change.currentValue = info.valueToday;
      if (info.matured && inv.status !== 'matured' && inv.status !== 'completed') change.status = 'matured';
      if (Object.keys(change).length) updates.set(inv.id, change);
    }
    if (!updates.size) return;
    patch(current => ({
      investments: current.investments.map(i => (updates.has(i.id) ? { ...i, ...updates.get(i.id) } : i)),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, todayISO, state.investments]);

  // Budget alerts the moment this month's spending in a category passes 80% or 100%. Shown after
  // the "added" toast so it is not replaced by it; the first load is only a starting point.
  const prevTxRef = useRef<HisabState['transactions'] | null>(null);
  const budgetToastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (budgetToastTimer.current) clearTimeout(budgetToastTimer.current); }, []);
  useEffect(() => {
    if (!loaded) return;
    const before = prevTxRef.current;
    prevTxRef.current = state.transactions;
    if (!before || before === state.transactions) return;
    const crossings = budgetCrossings(before, state.transactions, state.budgets, todayISO.slice(0, 7));
    if (!crossings.length) return;
    const worst = crossings.find(c => c.level === 100) || crossings[0];
    // Not cancelled by the next ledger change (an auto-added bill can follow at once), only on unmount.
    if (budgetToastTimer.current) clearTimeout(budgetToastTimer.current);
    budgetToastTimer.current = setTimeout(() => {
      showToast({
        type: worst.level === 100 ? 'danger' : 'warning',
        title: worst.level === 100 ? `${worst.category} budget crossed ⚠️` : `${worst.category} budget 80% used`,
        message:
          `${formatMoney(worst.spent, state.currency)} of ${formatMoney(worst.limit, state.currency)} this month` +
          (worst.level === 100
            ? `, ${formatMoney(worst.spent - worst.limit, state.currency)} over.`
            : `. ${formatMoney(worst.limit - worst.spent, state.currency)} left.`) +
          (crossings.length > 1 ? ` Also: ${crossings.filter(c => c !== worst).map(c => c.category).join(', ')}.` : ''),
        duration: 4500,
      });
    }, 1700);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, state.transactions]);

  // Recurring bills with auto-add go into the ledger on their due day. Waits for the cloud copy
  // when signed in, so an entry already added on another phone is seen and not doubled.
  const cloudSettled = localOnly || !user || user.isAnonymous || cloudHydrated;
  useEffect(() => {
    if (!loaded || !cloudSettled) return;
    const { entries, doneRuleIds } = dueRecurringEntries(state.recurringRules || [], state.transactions, todayISO);
    if (!doneRuleIds.length) return;
    const month = todayISO.slice(0, 7);
    const done = new Set(doneRuleIds);
    patch(current => ({
      recurringRules: current.recurringRules.map(r => (done.has(r.id) ? { ...r, lastAddedMonth: month } : r)),
    }));
    if (entries.length) {
      addTransactions(
        entries.map(e => ({ ...e, id: uid() })),
        entries.length === 1
          ? `Recurring: ${entries[0].title} added`
          : `${entries.length} recurring bills added: ${entries.map(e => e.title).join(', ')}`,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, cloudSettled, todayISO, state.recurringRules]);

  // Home-screen quick actions (long-press the app icon) arrive as dailyhisab:// links. They are held
  // until the app is loaded, unlocked and signed in, then open the matching screen.
  const { setAppMode } = useAppMode();
  const pendingLinkRef = useRef<QuickAction | null>(null);
  const [linkTick, setLinkTick] = useState(0);
  useEffect(() => {
    const take = (url: string | null) => {
      const action = parseQuickAction(url);
      if (!action) return;
      pendingLinkRef.current = action;
      setLinkTick(t => t + 1);
    };
    Linking.getInitialURL().then(take).catch(() => undefined);
    const sub = Linking.addEventListener('url', event => take(event.url));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    const action = pendingLinkRef.current;
    if (!action || !loaded || isLocked || shouldShowAuthGate) return;
    pendingLinkRef.current = null;
    setAppMode('hisab');
    if (action === 'add-expense') {
      setManual(current => ({ ...current, type: 'expense' }));
      openTab('hisab');
    } else if (action === 'voice') {
      resetVoiceState();
      setVoiceModalOpen(true);
    } else if (action === 'pay') {
      setPhonePeModalOpen(true);
    }
  }, [linkTick, loaded, isLocked, shouldShowAuthGate, openTab, resetVoiceState, setAppMode]);

  return { todayISO, prevTxRef, budgetToastTimer, cloudSettled, setAppMode, pendingLinkRef, linkTick, setLinkTick };
}
