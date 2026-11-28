import { dueRecurringEntries, ruleDueDate } from '../recurringAuto';
import type { RecurringRule, Transaction } from '../../types';

const rule = (over: Partial<RecurringRule> = {}): RecurringRule => ({
  id: 'r1', title: 'WiFi', amount: 599, category: 'Bills', type: 'expense', paymentMethod: 'Auto-Debit',
  frequency: 'monthly', dayOfMonth: 5, active: true, autoAdd: true, ...over,
});

describe('ruleDueDate', () => {
  it('clamps to the end of short months', () => {
    expect(ruleDueDate({ dayOfMonth: 31 }, '2026-02')).toBe('2026-02-28');
    expect(ruleDueDate({ dayOfMonth: 5 }, '2026-11')).toBe('2026-11-05');
  });
});

describe('dueRecurringEntries', () => {
  it('adds a due rule once, on its due date', () => {
    const { entries, doneRuleIds } = dueRecurringEntries([rule()], [], '2026-11-28');
    expect(entries).toEqual([expect.objectContaining({ date: '2026-11-05', title: 'WiFi', amount: 599 })]);
    expect(doneRuleIds).toEqual(['r1']);
  });

  it('waits for the due day, and skips months already done', () => {
    expect(dueRecurringEntries([rule({ dayOfMonth: 30 })], [], '2026-11-28').entries).toHaveLength(0);
    expect(dueRecurringEntries([rule({ lastAddedMonth: '2026-11' })], [], '2026-11-28').doneRuleIds).toHaveLength(0);
  });

  it('does not double an entry that is already in the ledger', () => {
    const existing: Transaction = { id: 't', date: '2026-11-06', title: 'wifi ', amount: 599, category: 'Bills', type: 'expense', paymentMethod: 'UPI' };
    const { entries, doneRuleIds } = dueRecurringEntries([rule()], [existing], '2026-11-28');
    expect(entries).toHaveLength(0);
    expect(doneRuleIds).toEqual(['r1']);
  });

  it('leaves paused, manual and non-monthly rules alone', () => {
    const rules = [rule({ id: 'a', active: false }), rule({ id: 'b', autoAdd: false }), rule({ id: 'c', autoAdd: undefined }), rule({ id: 'd', frequency: 'yearly' })];
    expect(dueRecurringEntries(rules, [], '2026-11-28')).toEqual({ entries: [], doneRuleIds: [] });
  });
});
