import type { Transaction, TxType } from '../types';
import { fromPaise, toPaise } from './money';

export type TypeTotals = Record<TxType, number>;

export type MonthSummary = {
  /** Totals per transaction type, in rupees. */
  totals: TypeTotals;
  /** Expense spend per category, in rupees. */
  expenseByCategory: Record<string, number>;
  /** Spend charged to each credit card (any type), in rupees. */
  byCard: Record<string, number>;
  count: number;
};

export type LedgerSummary = {
  allTime: TypeTotals;
  /** Keyed by YYYY-MM. */
  months: Map<string, MonthSummary>;
};

const emptyPaise = (): Record<TxType, number> => ({ income: 0, expense: 0, investment: 0, emi: 0 });

/**
 * Single pass over every transaction producing all-time and per-month totals in exact paise.
 * Screens look values up in O(1) instead of filtering the whole ledger again and again.
 */
export function summariseLedger(transactions: readonly Transaction[]): LedgerSummary {
  const allTime = emptyPaise();
  type Acc = { totals: Record<TxType, number>; cat: Record<string, number>; card: Record<string, number>; count: number };
  const acc = new Map<string, Acc>();

  for (const tx of transactions) {
    const paise = toPaise(tx.amount);
    const type: TxType = tx.type in allTime ? tx.type : 'expense';
    allTime[type] += paise;
    const key = (tx.date || '').slice(0, 7);
    let m = acc.get(key);
    if (!m) {
      m = { totals: emptyPaise(), cat: {}, card: {}, count: 0 };
      acc.set(key, m);
    }
    m.count += 1;
    m.totals[type] += paise;
    if (type === 'expense') m.cat[tx.category] = (m.cat[tx.category] || 0) + paise;
    if (tx.linkedCreditCardId) m.card[tx.linkedCreditCardId] = (m.card[tx.linkedCreditCardId] || 0) + paise;
  }

  const toRupees = <K extends string>(rec: Record<K, number>) => {
    const out = {} as Record<K, number>;
    for (const k in rec) out[k] = fromPaise(rec[k]);
    return out;
  };

  const months = new Map<string, MonthSummary>();
  acc.forEach((m, key) => {
    months.set(key, { totals: toRupees(m.totals), expenseByCategory: toRupees(m.cat), byCard: toRupees(m.card), count: m.count });
  });
  return { allTime: toRupees(allTime), months };
}

const EMPTY_MONTH: MonthSummary = Object.freeze({
  totals: Object.freeze({ income: 0, expense: 0, investment: 0, emi: 0 }),
  expenseByCategory: Object.freeze({}),
  byCard: Object.freeze({}),
  count: 0,
}) as MonthSummary;

export const monthSummary = (ledger: LedgerSummary, monthYear: string): MonthSummary =>
  ledger.months.get(monthYear) || EMPTY_MONTH;

/** Income minus every outflow (expenses, investments, EMIs), exact to the paisa. */
export const netOf = (t: TypeTotals) =>
  fromPaise(toPaise(t.income) - toPaise(t.expense) - toPaise(t.investment) - toPaise(t.emi));
