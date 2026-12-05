import { cardDues, minimumDue, startCardTracking } from '../cardDues';
import { monthSummary, netOf, summariseLedger } from '../ledger';
import type { CreditCard, Transaction } from '../../types';

const card: CreditCard = { id: 'c1', name: 'HDFC Millennia', bank: 'HDFC', limit: 100000, statementDay: 1, dueDay: 20, currentOutstanding: 0, duesSince: '2026-12-01' };
const tx = (over: Partial<Transaction>): Transaction => ({ id: Math.random().toString(), date: '2026-12-05', title: 'x', amount: 0, category: 'Food', type: 'expense', paymentMethod: 'UPI', ...over });

describe('credit card spends and bill payments', () => {
  const salary = tx({ title: 'Salary', amount: 50000, type: 'income', category: 'Income' });
  const swiggy = tx({ title: 'Swiggy', amount: 2000, paymentMethod: 'Credit Card', linkedCreditCardId: 'c1' });
  const payment = tx({ title: 'Card payment', amount: 2000, type: 'transfer', category: 'Card Payment', cardPaymentFor: 'c1', date: '2026-12-20' });
  const since = { c1: '2026-12-01' };

  it('a card spend is spending, adds to the card dues, and leaves the bank balance alone', () => {
    const ledger = summariseLedger([salary, swiggy], since);
    const m = monthSummary(ledger, '2026-12');
    expect(m.totals.expense).toBe(2000);
    expect(netOf(ledger.allTime)).toBe(50000);
    expect(cardDues(card, [salary, swiggy])).toBe(2000);
  });

  it('paying the bill lowers the bank balance and the dues, and is not spending again', () => {
    const ledger = summariseLedger([salary, swiggy, payment], since);
    const m = monthSummary(ledger, '2026-12');
    expect(m.totals.expense).toBe(2000);
    expect(m.totals.transfer).toBe(2000);
    expect(netOf(ledger.allTime)).toBe(48000);
    expect(cardDues(card, [salary, swiggy, payment])).toBe(0);
  });

  it('a part payment leaves the rest due; a refund lowers the dues', () => {
    const part = { ...payment, amount: 500 };
    const refund = tx({ title: 'Refund', amount: 300, type: 'income', category: 'Income', linkedCreditCardId: 'c1' });
    expect(cardDues(card, [swiggy, part])).toBe(1500);
    expect(cardDues(card, [swiggy, part, refund])).toBe(1200);
    expect(netOf(summariseLedger([salary, swiggy, part, refund], since).allTime)).toBe(49500);
  });

  it('card spends before tracking started keep the old behaviour', () => {
    const old = { ...swiggy, date: '2026-11-20' };
    expect(netOf(summariseLedger([salary, old], since).allTime)).toBe(48000);
    expect(cardDues(card, [old])).toBe(0);
  });

  it('dues never go below zero: a bigger payment cleared older dues', () => {
    const big = { ...payment, amount: 5000 };
    const later = tx({ title: 'Zomato', amount: 400, linkedCreditCardId: 'c1', paymentMethod: 'Credit Card', date: '2026-12-25' });
    expect(cardDues(card, [swiggy, big])).toBe(0);
    expect(cardDues(card, [later, big, swiggy])).toBe(400);
  });

  it('a spend and its payment on the same day leave nothing due', () => {
    const sameDay = { ...payment, date: swiggy.date };
    expect(cardDues(card, [sameDay, swiggy])).toBe(0);
  });

  it('minimum due is 5%, at least ₹200', () => {
    expect(minimumDue(50000)).toBe(2500);
    expect(minimumDue(1000)).toBe(200);
    expect(minimumDue(150)).toBe(150);
    expect(minimumDue(0)).toBe(0);
  });

  it('starts tracking an old card, carrying over what was shown as due', () => {
    const oldCard: CreditCard = { ...card, duesSince: undefined, currentOutstanding: 5000 };
    const spend = tx({ date: '2026-12-01', amount: 700, linkedCreditCardId: 'c1', paymentMethod: 'Credit Card' });
    const next = startCardTracking([oldCard], [spend], '2026-12-02')!;
    expect(next[0]).toMatchObject({ currentOutstanding: 5700, duesSince: '2026-12-02' });
    expect(startCardTracking(next, [spend], '2026-12-02')).toBeNull();
  });
});
