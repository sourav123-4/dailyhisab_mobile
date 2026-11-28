import { buildMonthReportHtml } from '../monthReport';
import type { Transaction } from '../../types';

const tx = (id: string, date: string, title: string, amount: number, type: Transaction['type'], category = 'Food'): Transaction => ({
  id, date, title, amount, type, category, paymentMethod: 'UPI',
});

const txs = [
  tx('1', '2026-11-01', 'Salary', 50000, 'income', 'Income'),
  tx('2', '2026-11-03', 'Groceries <BigBasket>', 2500.5, 'expense'),
  tx('3', '2026-11-05', 'Rent', 15000, 'expense', 'Bills'),
  tx('4', '2026-10-30', 'Last month', 999, 'expense'),
];

describe('buildMonthReportHtml', () => {
  const html = buildMonthReportHtml({ monthYear: '2026-11', currency: '₹', transactions: txs, budgets: { Food: 2000, Health: 1000 }, generatedAt: new Date(2026, 10, 28) });

  it('covers only the month, with totals', () => {
    expect(html).toContain('Hisab statement · Nov 2026');
    expect(html).toContain('3 entries');
    expect(html).not.toContain('Last month');
    expect(html).toContain('₹&nbsp;50,000');
    expect(html).toContain('₹&nbsp;32,499.5');
  });

  it('escapes text and flags categories over budget', () => {
    expect(html).toContain('Groceries &lt;BigBasket&gt;');
    expect(html).not.toContain('<BigBasket>');
    expect(html).toContain('Over by ₹&nbsp;500.5');
    expect(html).toContain('<td>Health</td>');
  });

  it('handles an empty month', () => {
    expect(buildMonthReportHtml({ monthYear: '2025-01', currency: '₹', transactions: txs })).toContain('No entries this month.');
  });
});
