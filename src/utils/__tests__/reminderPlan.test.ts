import type { HisabState } from '../../types';
import { buildReminderPlan, MAX_REMINDERS, planFingerprint } from '../reminderPlan';

const base = (p: Partial<HisabState> = {}): HisabState => ({
  schemaVersion: 1, currency: '₹', theme: 'midnight', groqKey: '', transactions: [], loans: [],
  investments: [], salary: [], debts: [], recurringRules: [], creditCards: [], savingsGoals: [], budgets: {}, ...p,
});

const loan = { id: 'l1', name: 'Bike Loan', lender: 'HDFC', totalPrincipal: 100000, remainingAmount: 50000, monthlyEmi: 4200, interestRate: 10, emiDay: 31, status: 'Active' as const };
const at = (y: number, m: number, d: number, h = 9) => new Date(y, m - 1, d, h).getTime();

describe('buildReminderPlan', () => {
  it('reminds the day before and on the day, clamping day 31 to short months', () => {
    const plan = buildReminderPlan(base({ loans: [loan] }), new Date(2026, 10, 1, 8));
    const times = plan.filter(r => r.id.startsWith('emi:')).map(r => r.at);
    expect(times).toContain(at(2026, 11, 29)); // pre for Nov 30
    expect(times).toContain(at(2026, 11, 30)); // November has 30 days
    expect(times).toContain(at(2026, 12, 31));
    expect(plan[0].body).toContain('₹4,200');
    expect(plan[0].tab).toBe('loans');
  });

  it('skips an EMI already paid this month and closed loans', () => {
    const paid = base({
      loans: [loan, { ...loan, id: 'l2', name: 'Old', status: 'Paid Off' }],
      transactions: [{ id: 't', date: '2026-11-02', title: 'EMI - Bike Loan', amount: 4200, category: 'EMI', type: 'emi', paymentMethod: 'Bank' }],
    });
    const plan = buildReminderPlan(paid, new Date(2026, 10, 3));
    expect(plan.some(r => r.id.includes(':2026-11'))).toBe(false);
    expect(plan.some(r => r.id.includes('l2'))).toBe(false);
    expect(plan.some(r => r.id.includes(':2026-12'))).toBe(true);
  });

  it('never schedules in the past', () => {
    const now = new Date(2026, 10, 30, 12);
    expect(buildReminderPlan(base({ loans: [loan] }), now).every(r => r.at > now.getTime())).toBe(true);
  });

  it('covers Udhar, card bills, SIPs and recurring bills', () => {
    const plan = buildReminderPlan(base({
      debts: [{ id: 'd1', personName: 'Ravi', type: 'lent', amount: 2000, settledAmount: 500, date: '2026-11-01', dueDate: '2026-11-20', status: 'partially_paid' }],
      creditCards: [{ id: 'c1', name: 'Millennia', bank: 'HDFC', limit: 100000, statementDay: 1, dueDay: 18, currentOutstanding: 12000 }],
      investments: [{ id: 'i1', name: 'Nifty 50', category: 'MF', type: 'SIP', monthlySip: 3000, totalInvested: 0, currentValue: 0, platform: 'Groww', startDate: '2025-01-07', status: 'active', lastPaidMonth: '2026-11' }],
      recurringRules: [{ id: 'r1', title: 'Rent', amount: 15000, category: 'Rent', type: 'expense', paymentMethod: 'UPI', frequency: 'monthly', dayOfMonth: 5, active: true }],
    }), new Date(2026, 10, 1));
    const debt = plan.find(r => r.id === 'debt:d1:day')!;
    expect(debt.body).toBe('Collect ₹1,500 from Ravi today.');
    expect(plan.some(r => r.id.startsWith('card:c1:2026-11'))).toBe(true);
    expect(plan.some(r => r.id.startsWith('sip:i1:2026-11'))).toBe(false); // already paid
    expect(plan.some(r => r.id.startsWith('sip:i1:2026-12'))).toBe(true);
    expect(plan.some(r => r.id.startsWith('rule:r1:2026-11'))).toBe(true);
  });

  it('caps the plan and is sorted', () => {
    const loans = Array.from({ length: 40 }, (_, i) => ({ ...loan, id: `l${i}`, name: `Loan ${i}`, emiDay: (i % 28) + 1 }));
    const plan = buildReminderPlan(base({ loans }), new Date(2026, 10, 1));
    expect(plan.length).toBe(MAX_REMINDERS);
    expect(plan.every((r, i) => i === 0 || plan[i - 1].at <= r.at)).toBe(true);
  });

  it('fingerprint is stable for the same plan', () => {
    const s = base({ loans: [loan] });
    const now = new Date(2026, 10, 1);
    expect(planFingerprint(buildReminderPlan(s, now))).toBe(planFingerprint(buildReminderPlan(s, now)));
  });
});
