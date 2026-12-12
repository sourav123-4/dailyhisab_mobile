import { useCallback, useMemo } from 'react';
import { BillCalendarEvent, FinanceInsight } from '../../types';
import { isLoanActive } from '../../utils/loans';
import { cardDues } from '../../utils/cardDues';
import { monthSummary, netOf, summariseLedger } from '../../utils/ledger';
import { sumBy, toPaise, fromPaise } from '../../utils/money';
import { cmpStr } from '../../utils/fastFormat';
import { categories, money } from './helpers';
import type { Stage2 } from './hisab';

export function useHisabDerived(h: Stage2) {
  const { currentMonth, state } = h;
  // One exact (paise) pass over the whole ledger; every total below is an O(1) lookup into it.
  // Card spends since each card's tracking date do not leave the bank until the bill is paid.
  const cardsSince = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of state.creditCards || []) if (c.duesSince) map[c.id] = c.duesSince;
    return map;
  }, [state.creditCards]);
  const ledger = useMemo(() => summariseLedger(state.transactions, cardsSince), [state.transactions, cardsSince]);
  /** What each card owes now: opening dues + spends since − refunds − bill payments. */
  const cardDuesMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of state.creditCards || []) map[c.id] = cardDues(c, state.transactions);
    return map;
  }, [state.creditCards, state.transactions]);
  const getCardDues = useCallback((cardId: string) => cardDuesMap[cardId] || 0, [cardDuesMap]);

  const txs = useMemo(() => {
    return state.transactions
      .filter(tx => tx.date.startsWith(currentMonth))
      .sort((a, b) => {
        const dateA = a.date || '';
        const dateB = b.date || '';
        if (dateB !== dateA) return dateA < dateB ? 1 : -1;
        return cmpStr(String(b.id || ''), String(a.id || ''));
      });
  }, [state.transactions, currentMonth]);

  const getCreditCardSpend = useCallback((cardId: string, monthYear = currentMonth) => {
    return monthSummary(ledger, monthYear).byCard[cardId] || 0;
  }, [ledger, currentMonth]);

  const metrics = useMemo(() => {
    const month = monthSummary(ledger, currentMonth).totals;
    const all = ledger.allTime;
    const allTimeBalance = netOf(all);
    const portfolio = sumBy(state.investments, i => i.currentValue);
    const goalsSaved = sumBy(state.savingsGoals, g => g.currentAmount);
    const activeLoans = state.loans.filter(isLoanActive);
    return {
      totalIncome: month.income,
      totalExpenses: month.expense,
      totalInvestments: month.investment,
      totalEmisPaid: month.emi,
      allTimeIncome: all.income,
      allTimeExpenses: all.expense,
      allTimeBalance,
      portfolio,
      goalsSaved,
      totalMoney: fromPaise(toPaise(allTimeBalance) + toPaise(portfolio) + toPaise(goalsSaved)),
      sip: sumBy(state.investments, i => i.monthlySip),
      emiDue: sumBy(activeLoans, l => l.monthlyEmi),
      outstanding: sumBy(activeLoans, l => l.remainingAmount),
      cardDue: sumBy(state.creditCards, c => cardDuesMap[c.id] || 0),
      net: netOf(month),
    };
  }, [ledger, currentMonth, state.investments, state.savingsGoals, state.loans, state.creditCards, cardDuesMap]);

  const monthlyInsights = useMemo<FinanceInsight[]>(() => {
    const insights: FinanceInsight[] = [];
    const categorySpend = categories
      .map(category => ({
        category,
        spent: monthSummary(ledger, currentMonth).expenseByCategory[category] || 0,
        limit: state.budgets[category] || 0,
      }))
      .filter(item => item.spent || item.limit);
    const highestCategory = [...categorySpend].sort((a, b) => b.spent - a.spent)[0];
    const overBudget = categorySpend.filter(item => item.limit > 0 && item.spent > item.limit);
    const nearBudget = categorySpend.filter(item => item.limit > 0 && item.spent <= item.limit && item.spent / item.limit >= 0.8);
    const salaryPending = state.salary.some(record => record.monthYear === currentMonth && record.status === 'pending');

    if (metrics.totalIncome <= 0) {
      insights.push({ severity: 'warning', title: 'Income missing', detail: 'Add salary or income for this month to calculate exact available balance.' });
    } else if (metrics.net >= metrics.totalIncome * 0.2) {
      insights.push({ severity: 'good', title: 'Healthy savings', detail: `${money(metrics.net, state.currency)} is still available after recorded spending.` });
    } else {
      insights.push({ severity: 'warning', title: 'Low monthly buffer', detail: `Only ${money(metrics.net, state.currency)} remains in this cycle.` });
    }

    if (overBudget.length) {
      insights.push({ severity: 'danger', title: 'Budget exceeded', detail: `${overBudget.map(item => item.category).slice(0, 3).join(', ')} crossed the monthly limit.` });
    } else if (nearBudget.length) {
      insights.push({ severity: 'warning', title: 'Budget watch', detail: `${nearBudget.map(item => item.category).slice(0, 3).join(', ')} is above 80% of limit.` });
    } else if (categorySpend.some(item => item.limit > 0)) {
      insights.push({ severity: 'good', title: 'Budgets calm', detail: 'Recorded spending is within configured category limits.' });
    } else if (categorySpend.length) {
      insights.push({ severity: 'info', title: 'No budgets set', detail: 'Set monthly category limits in Settings to get budget alerts.' });
    }

    if (highestCategory?.spent) {
      insights.push({ severity: 'info', title: 'Top spend area', detail: `${highestCategory.category} is highest this month at ${money(highestCategory.spent, state.currency)}.` });
    }

    if (metrics.cardDue > 0) {
      insights.push({ severity: metrics.cardDue > metrics.totalIncome * 0.35 ? 'danger' : 'info', title: 'Card due', detail: `Credit card due/outstanding is ${money(metrics.cardDue, state.currency)}.` });
    }

    if (salaryPending) {
      insights.push({ severity: 'warning', title: 'Salary pending', detail: 'One salary record is still pending for this month.' });
    }

    if (!insights.length) {
      insights.push({ severity: 'info', title: 'Add entries', detail: 'Record income, expenses and budgets to unlock monthly insights.' });
    }

    return insights;
  }, [categories, currentMonth, ledger, metrics, state.budgets, state.currency, state.salary, txs]);

  const billCalendarEvents = useMemo<BillCalendarEvent[]>(() => {
    return state.loans
      .filter(loan => isLoanActive(loan) && loan.monthlyEmi > 0)
      .map(loan => ({
        id: loan.id,
        // Day 29-31 EMIs fall on the month's last day in shorter months.
        date: `${currentMonth}-${String(Math.min(loan.emiDay, new Date(Number(currentMonth.slice(0, 4)), Number(currentMonth.slice(5, 7)), 0).getDate())).padStart(2, '0')}`,
        title: `EMI - ${loan.name}`,
        amount: loan.monthlyEmi,
        type: 'emi' as const,
        status: txs.some(tx => tx.title === `EMI - ${loan.name}` || (tx.category === 'EMI' && tx.title.toLowerCase().includes(loan.name.toLowerCase())))
          ? ('paid' as const)
          : ('due' as const),
      }))
      .filter(event => event.amount > 0)
      .sort((a, b) => cmpStr(a.date, b.date));
  }, [currentMonth, state.loans, txs]);

  return { cardsSince, ledger, cardDuesMap, getCardDues, txs, getCreditCardSpend, metrics, monthlyInsights, billCalendarEvents };
}
