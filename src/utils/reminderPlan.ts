import { cardDues } from './cardDues';
import type { HisabState } from '../types';
import { isLoanActive } from './loans';
import { groupIN } from './fastFormat';

/** One phone notification to schedule. Pure data, so the plan can be unit-tested without a device. */
export type PlannedReminder = {
  id: string;
  title: string;
  body: string;
  /** Local fire time, epoch milliseconds. */
  at: number;
  /** Tab to open when the notification is tapped. */
  tab: 'loans' | 'invest' | 'debts' | 'planner' | 'hisab';
};

/** iOS keeps at most 64 pending local notifications per app; stay under it on both platforms. */
export const MAX_REMINDERS = 60;
/** How far ahead to plan. The plan is rebuilt on every launch and data change, so this stays fresh. */
export const HORIZON_DAYS = 62;
const REMIND_HOUR = 9;

const fmt = (amount: number, currency: string) =>
  `${currency}${groupIN(Number(amount) || 0)}`;

const daysInMonth = (year: number, month0: number) => new Date(year, month0 + 1, 0).getDate();

/** The given day in a month, clamped to the month's last day (EMI on 31st falls on 30th/28th). */
function dayInMonth(year: number, month0: number, day: number, hour = REMIND_HOUR) {
  const d = Math.min(Math.max(1, Math.round(day) || 1), daysInMonth(year, month0));
  return new Date(year, month0, d, hour, 0, 0, 0);
}

/** Due dates of a monthly payment from `now` up to the horizon (this month and the next ones). */
function monthlyDueDates(day: number, now: Date, horizonEnd: number): Date[] {
  const out: Date[] = [];
  for (let i = 0; i < 3; i += 1) {
    const due = dayInMonth(now.getFullYear(), now.getMonth() + i, day);
    // new Date(y, 12+, ...) rolls the year over correctly.
    if (due.getTime() > horizonEnd) break;
    out.push(due);
  }
  return out;
}

const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

/** Parses YYYY-MM-DD as a local date at the reminder hour; null if invalid. */
function parseLocalDate(value?: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value || '');
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), REMIND_HOUR, 0, 0, 0);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Builds the reminders a user should get over the next weeks: a heads-up the day before and a
 * nudge on the due day for EMIs, SIPs, card bills, recurring bills and Udhar due dates.
 * Payments already recorded for a month are skipped for that month.
 */
export function buildReminderPlan(state: HisabState, now: Date = new Date()): PlannedReminder[] {
  const currency = state.currency || '₹';
  const nowMs = now.getTime();
  const horizonEnd = nowMs + HORIZON_DAYS * 86400000;
  const plan: PlannedReminder[] = [];

  // Titles already recorded per month, to skip dues that are paid.
  const paidByMonth = new Map<string, string[]>();
  for (const tx of state.transactions || []) {
    const key = (tx.date || '').slice(0, 7);
    if (!key) continue;
    const list = paidByMonth.get(key);
    const title = (tx.title || '').toLowerCase();
    if (list) list.push(title);
    else paidByMonth.set(key, [title]);
  }
  const isPaid = (due: Date, needle: string) =>
    !!needle && (paidByMonth.get(monthKey(due)) || []).some(t => t.includes(needle.toLowerCase()));

  const push = (id: string, due: Date, title: string, dayBefore: string, onDay: string, tab: PlannedReminder['tab']) => {
    const before = due.getTime() - 86400000;
    if (before > nowMs) plan.push({ id: `${id}:pre`, title, body: dayBefore, at: before, tab });
    if (due.getTime() > nowMs) plan.push({ id: `${id}:day`, title, body: onDay, at: due.getTime(), tab });
  };

  for (const loan of state.loans || []) {
    if (!isLoanActive(loan) || !(loan.monthlyEmi > 0)) continue;
    for (const due of monthlyDueDates(loan.emiDay || 1, now, horizonEnd)) {
      if (isPaid(due, loan.name)) continue;
      const amt = fmt(loan.monthlyEmi, currency);
      push(`emi:${loan.id}:${monthKey(due)}`, due, `EMI due · ${loan.name}`,
        `${amt} EMI to ${loan.lender || 'your lender'} is due tomorrow.`,
        `${amt} EMI to ${loan.lender || 'your lender'} is due today.`, 'loans');
    }
  }

  for (const inv of state.investments || []) {
    if ((inv.status && inv.status !== 'active') || !(inv.monthlySip > 0)) continue;
    const start = parseLocalDate(inv.startDate);
    for (const due of monthlyDueDates(start ? start.getDate() : 5, now, horizonEnd)) {
      if (inv.lastPaidMonth === monthKey(due) || isPaid(due, inv.name)) continue;
      const amt = fmt(inv.monthlySip, currency);
      push(`sip:${inv.id}:${monthKey(due)}`, due, `SIP due · ${inv.name}`,
        `${amt} SIP is due tomorrow. Keep enough balance in the account.`,
        `${amt} SIP is due today.`, 'invest');
    }
  }

  for (const card of state.creditCards || []) {
    const dues = cardDues(card, state.transactions || []);
    if (!(dues > 0) || !card.dueDay) continue;
    for (const due of monthlyDueDates(card.dueDay, now, horizonEnd)) {
      const amt = fmt(dues, currency);
      push(`card:${card.id}:${monthKey(due)}`, due, `Card bill · ${card.name}`,
        `${amt} outstanding on your ${card.bank || ''} card is due tomorrow. Pay to avoid interest.`.replace('  ', ' '),
        `${amt} card payment is due today.`, 'planner');
    }
  }

  for (const rule of state.recurringRules || []) {
    if (!rule.active || rule.frequency !== 'monthly' || rule.type === 'income' || !(rule.amount > 0)) continue;
    for (const due of monthlyDueDates(rule.dayOfMonth || 1, now, horizonEnd)) {
      if (isPaid(due, rule.title)) continue;
      const amt = fmt(rule.amount, currency);
      push(`rule:${rule.id}:${monthKey(due)}`, due, `Bill due · ${rule.title}`,
        `${amt} is due tomorrow.`, `${amt} is due today.`, 'planner');
    }
  }

  for (const debt of state.debts || []) {
    const remaining = (Number(debt.amount) || 0) - (Number(debt.settledAmount) || 0);
    const due = parseLocalDate(debt.dueDate);
    if (debt.status === 'settled' || remaining <= 0 || !due || due.getTime() > horizonEnd) continue;
    const amt = fmt(remaining, currency);
    const lent = debt.type === 'lent';
    push(`debt:${debt.id}`, due, lent ? `Udhar to collect · ${debt.personName}` : `Udhar to repay · ${debt.personName}`,
      lent ? `${debt.personName} owes you ${amt}, due tomorrow.` : `You owe ${debt.personName} ${amt}, due tomorrow.`,
      lent ? `Collect ${amt} from ${debt.personName} today.` : `Repay ${amt} to ${debt.personName} today.`, 'debts');
  }

  return plan.sort((a, b) => a.at - b.at).slice(0, MAX_REMINDERS);
}

/** Cheap identity of a plan, so unchanged plans are not rescheduled on every state change. */
export function planFingerprint(plan: PlannedReminder[]) {
  return plan.map(r => `${r.id}|${r.at}|${r.body}`).join('\n');
}
