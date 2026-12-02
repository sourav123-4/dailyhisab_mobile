import type { Transaction } from '../../types';
import { monthSummary, netOf, summariseLedger } from '../ledger';

const tx = (p: Partial<Transaction>): Transaction => ({
  id: Math.random().toString(36), date: '2026-11-05', title: 't', amount: 0, category: 'Food',
  type: 'expense', paymentMethod: 'UPI', ...p,
});

describe('summariseLedger', () => {
  const ledger = summariseLedger([
    tx({ type: 'income', amount: 50000, category: 'Salary' }),
    tx({ amount: 0.1, category: 'Food' }),
    tx({ amount: 0.2, category: 'Food' }),
    tx({ amount: 1200, category: 'Fuel', linkedCreditCardId: 'card1' }),
    tx({ type: 'investment', amount: 3000, category: 'SIP' }),
    tx({ type: 'emi', amount: 8500.5, category: 'EMI' }),
    tx({ date: '2026-10-30', amount: 999.99, category: 'Food', linkedCreditCardId: 'card1' }),
  ]);

  it('totals each month exactly', () => {
    const nov = monthSummary(ledger, '2026-11');
    expect(nov.totals).toEqual({ income: 50000, expense: 1200.3, investment: 3000, emi: 8500.5, transfer: 0, cardDeferred: 0 });
    expect(nov.expenseByCategory).toEqual({ Food: 0.3, Fuel: 1200 });
    expect(nov.byCard).toEqual({ card1: 1200 });
    expect(nov.count).toBe(6);
    expect(netOf(nov.totals)).toBe(37299.2);
  });

  it('keeps months separate and totals all time', () => {
    expect(monthSummary(ledger, '2026-10').byCard.card1).toBe(999.99);
    expect(ledger.allTime.expense).toBe(2200.29);
  });

  it('returns zeros for a month with no entries', () => {
    const empty = monthSummary(ledger, '2025-01');
    expect(empty.totals).toEqual({ income: 0, expense: 0, investment: 0, emi: 0, transfer: 0, cardDeferred: 0 });
    expect(empty.count).toBe(0);
  });

  it('handles 50k transactions quickly', () => {
    const many = Array.from({ length: 50000 }, (_, i) =>
      tx({ date: `2026-${String((i % 12) + 1).padStart(2, '0')}-10`, amount: (i % 500) + 0.5 }));
    const t0 = Date.now();
    const big = summariseLedger(many);
    expect(Date.now() - t0).toBeLessThan(500);
    expect(big.months.size).toBe(12);
  });
});
