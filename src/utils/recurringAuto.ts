import type { RecurringRule, Transaction } from '../types';

const pad = (n: number) => String(n).padStart(2, '0');
const daysInMonth = (year: number, month1: number) => new Date(year, month1, 0).getDate();

/** The rule's due date in a YYYY-MM month; a day past the month's end falls on its last day. */
export function ruleDueDate(rule: Pick<RecurringRule, 'dayOfMonth'>, monthYear: string): string {
  const [y, m] = monthYear.split('-').map(Number);
  const day = Math.min(Math.max(1, Math.round(rule.dayOfMonth) || 1), daysInMonth(y, m));
  return `${monthYear}-${pad(day)}`;
}

const sameEntry = (tx: Transaction, rule: RecurringRule, monthYear: string) =>
  (tx.date || '').startsWith(monthYear) &&
  tx.title.trim().toLowerCase() === rule.title.trim().toLowerCase() &&
  Math.abs((Number(tx.amount) || 0) - rule.amount) < 0.005;

/**
 * Monthly rules with auto-add whose due day has come this month and that have not added their
 * entry yet. An entry already in the ledger (same title and amount this month, added by hand or
 * with "Generate") counts as done, so nothing is doubled.
 */
export function dueRecurringEntries(
  rules: readonly RecurringRule[],
  transactions: readonly Transaction[],
  today: string,
): { entries: Omit<Transaction, 'id'>[]; doneRuleIds: string[] } {
  const monthYear = today.slice(0, 7);
  const entries: Omit<Transaction, 'id'>[] = [];
  const doneRuleIds: string[] = [];
  for (const rule of rules) {
    if (!rule.active || !rule.autoAdd || rule.frequency !== 'monthly' || !(rule.amount > 0)) continue;
    if (rule.lastAddedMonth === monthYear) continue;
    const date = ruleDueDate(rule, monthYear);
    if (date > today) continue;
    doneRuleIds.push(rule.id);
    if (transactions.some(tx => sameEntry(tx, rule, monthYear))) continue;
    entries.push({
      date,
      title: rule.title,
      amount: rule.amount,
      category: rule.category,
      type: rule.type,
      paymentMethod: rule.paymentMethod,
      notes: 'Added automatically (recurring)',
    });
  }
  return { entries, doneRuleIds };
}
