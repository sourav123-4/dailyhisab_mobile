import type { Transaction } from '../types';

export type BudgetCrossing = { category: string; level: 80 | 100; spent: number; limit: number };

function spendByCategory(transactions: readonly Transaction[], monthYear: string) {
  const out: Record<string, number> = {};
  for (const tx of transactions) {
    if (tx.type !== 'expense' || !(tx.date || '').startsWith(monthYear)) continue;
    out[tx.category] = (out[tx.category] || 0) + (Number(tx.amount) || 0);
  }
  return out;
}

/**
 * Budgets whose month's spending went past 80% or 100% between two versions of the ledger, e.g.
 * right after an expense is added. Only the highest level crossed is reported per category.
 */
export function budgetCrossings(
  before: readonly Transaction[],
  after: readonly Transaction[],
  budgets: Record<string, number> | undefined,
  monthYear: string,
): BudgetCrossing[] {
  if (!budgets) return [];
  const was = spendByCategory(before, monthYear);
  const now = spendByCategory(after, monthYear);
  const out: BudgetCrossing[] = [];
  for (const [category, limit] of Object.entries(budgets)) {
    if (!(limit > 0)) continue;
    const prev = (was[category] || 0) / limit;
    const next = (now[category] || 0) / limit;
    if (prev <= 1 && next > 1) out.push({ category, level: 100, spent: now[category], limit });
    else if (prev < 0.8 && next >= 0.8 && next <= 1) out.push({ category, level: 80, spent: now[category], limit });
  }
  return out;
}
