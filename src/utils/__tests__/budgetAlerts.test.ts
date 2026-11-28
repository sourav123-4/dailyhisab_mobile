import { budgetCrossings } from '../budgetAlerts';
import type { Transaction } from '../../types';

const tx = (id: string, amount: number, category = 'Food', date = '2026-11-10', type: Transaction['type'] = 'expense'): Transaction => ({
  id, date, title: id, amount, category, type, paymentMethod: 'UPI',
});

describe('budgetCrossings', () => {
  const budgets = { Food: 1000, Bills: 5000 };
  const before = [tx('a', 700)];

  it('reports crossing 80%', () => {
    expect(budgetCrossings(before, [...before, tx('b', 150)], budgets, '2026-11')).toEqual([{ category: 'Food', level: 80, spent: 850, limit: 1000 }]);
  });

  it('reports only 100% when one expense jumps past both', () => {
    expect(budgetCrossings(before, [...before, tx('b', 400)], budgets, '2026-11')).toEqual([{ category: 'Food', level: 100, spent: 1100, limit: 1000 }]);
  });

  it('stays quiet when already past, for other months, income, and categories without a budget', () => {
    const over = [tx('a', 1200)];
    expect(budgetCrossings(over, [...over, tx('b', 10)], budgets, '2026-11')).toEqual([]);
    expect(budgetCrossings(before, [...before, tx('b', 400, 'Food', '2026-10-31')], budgets, '2026-11')).toEqual([]);
    expect(budgetCrossings(before, [...before, tx('b', 400, 'Food', '2026-11-11', 'income')], budgets, '2026-11')).toEqual([]);
    expect(budgetCrossings([], [tx('c', 99999, 'Travel')], budgets, '2026-11')).toEqual([]);
  });
});
