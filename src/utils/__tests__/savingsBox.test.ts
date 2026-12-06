import { holdingChangeForEntry, isBoxWithdrawal, detectInvestmentKind, SAVINGS_BOX_CATEGORY } from '../investmentEntry';
import { parseInvestmentLine, normalizeInvestmentLine } from '../quickLine';
import { recordUpdateForEntry } from '../links';
import type { HisabState, Investment, Transaction } from '../../types';

const box: Investment = { id: 'B1', name: 'Home box', category: SAVINGS_BOX_CATEGORY, type: 'Savings', monthlySip: 0, totalInvested: 5000, currentValue: 5000, platform: 'Home', startDate: '2026-12-01', targetAmount: 50000 };
const tx = (over: Partial<Transaction>): Transaction => ({ id: 't', date: '2026-12-06', title: 'x', amount: 0, category: 'Investment', type: 'investment', paymentMethod: 'Cash', ...over });

describe('savings box', () => {
  it('is recognised in English, Hindi and Bengali words', () => {
    for (const t of ['2000 in savings box', 'gullak 500', 'piggy bank 1000', 'money box 300']) expect(detectInvestmentKind(t)?.kind).toBe('Savings box');
    expect(detectInvestmentKind('500 groceries')).toBeNull();
  });

  it('knows taking money out from putting it in', () => {
    expect(isBoxWithdrawal('gullak se 500 nikala')).toBe(true);
    expect(isBoxWithdrawal('took 500 from savings box')).toBe(true);
    expect(isBoxWithdrawal('box theke 300 tullam')).toBe(false); // "box" alone is not a savings box
    expect(isBoxWithdrawal('2000 in savings box')).toBe(false);
  });

  it('new money goes into the box you have; a first box is created with no SIP and no interest', () => {
    expect(holdingChangeForEntry(tx({ title: 'savings box', amount: 2000 }), [box])).toEqual({ addToId: 'B1', amount: 2000 });
    expect(holdingChangeForEntry(tx({ title: 'home savings box', amount: 2000 }), [box])).toEqual({ addToId: 'B1', amount: 2000 });
    const first = holdingChangeForEntry(tx({ title: 'gullak', amount: 700 }), []) as { create: Omit<Investment, 'id'> };
    expect(first.create).toMatchObject({ category: SAVINGS_BOX_CATEGORY, totalInvested: 700, currentValue: 700, monthlySip: 0 });
  });

  it('reads a box with a target from one line', () => {
    expect(parseInvestmentLine('home savings box 5000 target 50000')).toMatchObject({ kind: 'Savings box', amount: 5000, targetAmount: 50000, name: 'Home box' });
    expect(parseInvestmentLine('gullak 2000 goal 1 lakh')).toMatchObject({ amount: 2000, targetAmount: 100000 });
    expect(normalizeInvestmentLine({ kind: 'savings box', name: 'Phone', amount: 3000, targetAmount: 20000 })).toMatchObject({ kind: 'Savings box', name: 'Phone Savings box', targetAmount: 20000 });
  });

  it('deleting a take-out entry puts the money back in the box; deleting a put-in takes it out', () => {
    const state = { investments: [box], debts: [], loans: [], salary: [], savingsGoals: [] } as unknown as HisabState;
    const takeOut = tx({ type: 'income', amount: 1000, link: { kind: 'investment', id: 'B1' } });
    expect(recordUpdateForEntry(state, takeOut, null)!.patch.investments![0]).toMatchObject({ currentValue: 6000 });
    const putIn = tx({ type: 'investment', amount: 1000, link: { kind: 'investment', id: 'B1' } });
    expect(recordUpdateForEntry(state, putIn, null)!.patch.investments![0]).toMatchObject({ currentValue: 4000 });
  });
});

import { netOf, summariseLedger } from '../ledger';
describe('savings box in the totals', () => {
  it('taking money out lowers Invested, not counted as income; the balance is the same', () => {
    const salary = tx({ id: 's', type: 'income', category: 'Income', amount: 50000 });
    const putIn = tx({ id: 'p', type: 'investment', amount: 7000 });
    const takeOut = tx({ id: 'o', type: 'income', category: SAVINGS_BOX_CATEGORY, amount: 1000 });
    const l = summariseLedger([salary, putIn, takeOut]);
    expect(l.allTime.income).toBe(50000);
    expect(l.allTime.investment).toBe(6000);
    expect(netOf(l.allTime)).toBe(44000);
  });
});
