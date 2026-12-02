import type { Transaction } from '../types';
import { formatMonthLabel } from './date';
import { monthSummary, netOf, summariseLedger } from './ledger';
import { fromPaise, toPaise } from './money';

const esc = (value: unknown) =>
  String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!));

const amount = (rupees: number, currency: string) =>
  `${esc(currency)}&nbsp;${(Math.round((rupees || 0) * 100) / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

const TYPE_LABEL: Record<string, string> = { income: 'Income', expense: 'Expense', investment: 'Investment', emi: 'EMI', transfer: 'Card payment' };

export type MonthReportInput = {
  monthYear: string;
  currency: string;
  /** Any transactions; only the month's are used. */
  transactions: readonly Transaction[];
  budgets?: Record<string, number>;
  generatedAt?: Date;
};

/**
 * A printable HTML statement for one month: totals, spend by category against budget, the
 * biggest expenses and every entry. Rendered to PDF by expo-print. Pure, so it is unit-tested.
 */
export function buildMonthReportHtml(input: MonthReportInput): string {
  const { monthYear, currency } = input;
  const txs = input.transactions
    .filter(t => (t.date || '').startsWith(monthYear))
    .sort((a, b) => a.date.localeCompare(b.date));
  const m = monthSummary(summariseLedger(txs), monthYear);
  const net = netOf(m.totals);
  const expense = m.totals.expense;
  const budgets = input.budgets || {};
  const categories = Object.keys({ ...m.expenseByCategory, ...Object.fromEntries(Object.keys(budgets).filter(k => budgets[k] > 0).map(k => [k, 0])) })
    .map(category => ({ category, spent: m.expenseByCategory[category] || 0, budget: budgets[category] || 0 }))
    .sort((a, b) => b.spent - a.spent);
  const topExpenses = txs.filter(t => t.type === 'expense').sort((a, b) => b.amount - a.amount).slice(0, 5);
  const generated = (input.generatedAt || new Date()).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  const label = formatMonthLabel(monthYear);

  const card = (title: string, value: number, tone = '') =>
    `<div class="card ${tone}"><div class="k">${esc(title)}</div><div class="v">${amount(value, currency)}</div></div>`;

  const categoryRows = categories.length
    ? categories.map(c => {
        const share = expense > 0 ? Math.round((c.spent / expense) * 100) : 0;
        const over = c.budget > 0 && c.spent > c.budget;
        const used = c.budget > 0 ? Math.min(100, Math.round((c.spent / c.budget) * 100)) : share;
        return `<tr>
          <td>${esc(c.category)}</td>
          <td class="r">${amount(c.spent, currency)}</td>
          <td class="r">${share}%</td>
          <td class="r">${c.budget > 0 ? amount(c.budget, currency) : '—'}</td>
          <td><div class="bar"><div class="fill ${over ? 'over' : ''}" style="width:${used}%"></div></div>${over ? `<div class="warn">Over by ${amount(fromPaise(toPaise(c.spent) - toPaise(c.budget)), currency)}</div>` : ''}</td>
        </tr>`;
      }).join('')
    : '<tr><td colspan="5" class="muted">No expenses this month.</td></tr>';

  const entryRows = txs.length
    ? txs.map(t => `<tr>
        <td>${esc(t.date)}</td>
        <td>${esc(t.title)}${t.notes ? `<div class="muted small">${esc(t.notes)}</div>` : ''}</td>
        <td>${esc(t.category)}</td>
        <td>${esc(TYPE_LABEL[t.type] || t.type)}</td>
        <td>${esc(t.paymentMethod)}</td>
        <td class="r ${t.type === 'income' ? 'in' : ''}">${t.type === 'income' ? '+' : '−'}${amount(t.amount, currency)}</td>
      </tr>`).join('')
    : '<tr><td colspan="6" class="muted">No entries this month.</td></tr>';

  return `<!doctype html><html><head><meta charset="utf-8"><title>Hisab statement ${esc(label)}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: -apple-system, Roboto, "Segoe UI", Arial, sans-serif; color: #111827; margin: 28px; font-size: 12px; }
  h1 { font-size: 22px; margin: 0; }
  h2 { font-size: 14px; margin: 22px 0 8px; }
  .sub { color: #6b7280; margin-top: 4px; }
  .cards { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px; }
  .card { flex: 1 1 120px; border: 1px solid #e5e7eb; border-radius: 10px; padding: 10px 12px; }
  .card .k { color: #6b7280; font-size: 11px; }
  .card .v { font-size: 16px; font-weight: 700; margin-top: 3px; }
  .card.good .v { color: #047857; } .card.bad .v { color: #b91c1c; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; color: #6b7280; font-weight: 600; font-size: 11px; border-bottom: 1px solid #e5e7eb; padding: 6px 4px; }
  td { border-bottom: 1px solid #f3f4f6; padding: 6px 4px; vertical-align: top; }
  tr { page-break-inside: avoid; }
  .r { text-align: right; white-space: nowrap; }
  .in { color: #047857; }
  .muted { color: #6b7280; } .small { font-size: 10px; }
  .bar { height: 6px; background: #f3f4f6; border-radius: 3px; overflow: hidden; min-width: 80px; margin-top: 4px; }
  .fill { height: 6px; background: #7c3aed; } .fill.over { background: #dc2626; }
  .warn { color: #b91c1c; font-size: 10px; margin-top: 2px; }
  footer { margin-top: 24px; color: #9ca3af; font-size: 10px; }
</style></head><body>
  <h1>Hisab statement · ${esc(label)}</h1>
  <div class="sub">${m.count} entr${m.count === 1 ? 'y' : 'ies'} · generated ${esc(generated)}</div>
  <div class="cards">
    ${card('Income', m.totals.income, 'good')}
    ${card('Expenses', m.totals.expense)}
    ${card('EMIs', m.totals.emi)}
    ${card('Invested', m.totals.investment)}
    ${card(net >= 0 ? 'Left over' : 'Overspent', Math.abs(net), net >= 0 ? 'good' : 'bad')}
  </div>
  <h2>Spending by category</h2>
  <table><thead><tr><th>Category</th><th class="r">Spent</th><th class="r">Share</th><th class="r">Budget</th><th>Budget used</th></tr></thead>
  <tbody>${categoryRows}</tbody></table>
  ${topExpenses.length ? `<h2>Biggest expenses</h2><table><tbody>${topExpenses.map(t => `<tr><td>${esc(t.date)}</td><td>${esc(t.title)}</td><td>${esc(t.category)}</td><td class="r">${amount(t.amount, currency)}</td></tr>`).join('')}</tbody></table>` : ''}
  <h2>All entries</h2>
  <table><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Type</th><th>Paid with</th><th class="r">Amount</th></tr></thead>
  <tbody>${entryRows}</tbody></table>
  <footer>Made with Wellth · Daily Hisab</footer>
</body></html>`;
}
