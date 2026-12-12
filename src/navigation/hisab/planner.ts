import { Alert, Share } from 'react-native';
import { CreditCard, DebtRecord, Frequency, SalaryRecord, SavingsGoal, Transaction, TxType } from '../../types';
import { defaultBillDays } from '../../utils/cardDues';
import { entriesOfRecord } from '../../utils/links';
import { monthSummary, netOf } from '../../utils/ledger';
import { splitEvenly } from '../../utils/money';
import { uid, today, numeric, clampDay, money, csvCell, migrateState } from './helpers';
import type { Stage6 } from './hisab';

export function useHisabPlanner(h: Stage6) {
  const { addTransactions, cardDuesMap, confirmRecordRemoval, currentMonth, deletedIdsRef, form, importText, ledger, markIdDeleted, patch, setBackupText, setCurrentMonth, setForm, setImportText, setState, showToast, state, syncItemToCloud, txs } = h;
  function addSalary(): boolean {
    const gross = numeric(form.salGross);
    const deductions = numeric(form.salDeduct);
    const net = numeric(form.salNet || gross - deductions);
    if (!net) {
      Alert.alert('Salary amount needed', 'Enter the gross salary or the net amount you received.');
      return false;
    }
    addSalaryRecord({
      monthYear: form.salMonth || currentMonth,
      company: form.salCompany || 'Company',
      grossAmount: gross,
      deductions,
      netAmount: net,
      status: (form.salStatus as 'credited' | 'pending') || 'credited',
    });
    setForm(current => ({ ...current, salCompany: '', salMonth: '', salGross: '', salDeduct: '', salNet: '', salStatus: '' }));
    return true;
  }

  function updateSalary(id: string): boolean {
    const rec = state.salary.find(r => r.id === id);
    if (!rec) return false;
    const gross = numeric(form.salGross);
    const deductions = numeric(form.salDeduct);
    const net = numeric(form.salNet || gross - deductions);
    if (!net) {
      Alert.alert('Salary amount needed', 'Enter the gross salary or the net amount you received.');
      return false;
    }
    const status = (form.salStatus as 'credited' | 'pending') || rec.status;
    const next: SalaryRecord = {
      ...rec,
      monthYear: form.salMonth || rec.monthYear,
      company: (form.salCompany || rec.company).trim(),
      grossAmount: gross || net,
      deductions,
      netAmount: net,
      status,
      receivedDate: status === 'credited' ? rec.receivedDate || today() : '',
    };
    const entries = entriesOfRecord('salary', rec, state.transactions);
    const title = `Salary - ${next.company}`;
    let transactions = state.transactions;
    if (status === 'credited' && entries.length) {
      // The income entry follows the record (the first one; a salary has one entry).
      const updated = { ...entries[0], amount: net, title, link: { kind: 'salary' as const, id } };
      syncItemToCloud('transactions', updated);
      transactions = transactions.map(t => (t.id === updated.id ? updated : t));
    } else if (status === 'credited') {
      const entry: Transaction = { id: uid(), date: next.receivedDate, title, amount: net, category: 'Income', type: 'income', paymentMethod: 'NetBanking', link: { kind: 'salary', id } };
      syncItemToCloud('transactions', entry);
      transactions = [entry, ...transactions];
    } else if (entries.length) {
      // Now pending: the money has not come in, so its entry goes.
      const gone = new Set(entries.map(t => t.id));
      gone.forEach(txId => markIdDeleted('transactions', txId));
      transactions = transactions.filter(t => !gone.has(t.id));
    }
    patch(current => ({
      salary: current.salary.map(r => (r.id === id ? next : r)),
      transactions: transactions === state.transactions ? current.transactions : transactions,
    }));
    setForm(current => ({ ...current, salCompany: '', salMonth: '', salGross: '', salDeduct: '', salNet: '', salStatus: '' }));
    showToast({ title: 'Salary updated', message: `${next.company} · ${money(net, state.currency)}${status === 'credited' ? '' : ' (pending)'}`, type: 'success' });
    return true;
  }

  /** Saves a salary record; a credited one also makes its income entry, linked to it. */
  function addSalaryRecord(input: Omit<SalaryRecord, 'id' | 'receivedDate'>) {
    const net = input.netAmount;
    const record: SalaryRecord = { ...input, id: uid(), receivedDate: input.status === 'credited' ? today() : '' };
    const entry: Transaction | null = record.status === 'credited'
      ? { id: uid(), date: today(), title: `Salary - ${record.company}`, amount: net, category: 'Income', type: 'income', paymentMethod: 'NetBanking', link: { kind: 'salary', id: record.id } }
      : null;
    if (entry) syncItemToCloud('transactions', entry);
    patch(current => ({
      salary: [record, ...current.salary],
      transactions: entry ? [entry, ...current.transactions] : current.transactions,
    }));
    showToast({
      title: record.status === 'credited' ? 'Salary Added' : 'Salary saved as pending',
      message: record.status === 'credited'
        ? `${record.company} salary of ${money(net, state.currency)} added to your balance`
        : `${record.company} salary of ${money(net, state.currency)} for ${record.monthYear}. Tap Credit when it arrives.`,
      type: 'success',
    });
  }

  function creditSalary(record: SalaryRecord) {
    if (record.status === 'credited') return;
    patch(current => ({
      salary: current.salary.map(item => item.id === record.id ? { ...item, status: 'credited', receivedDate: today(), netAmount: record.netAmount } : item),
      transactions: [{ id: uid(), date: today(), title: `Salary - ${record.company}`, amount: record.netAmount, category: 'Income', type: 'income', paymentMethod: 'NetBanking', link: { kind: 'salary', id: record.id } }, ...current.transactions],
    }));
    showToast({
      title: 'Salary Credited',
      message: `Credited ${money(record.netAmount, state.currency)} to ledger`,
      type: 'success',
    });
  }

  function removeSalary(id: string) {
    const rec = state.salary.find(r => r.id === id);
    if (rec) confirmRecordRemoval('salary', 'salary', rec, `${rec.company} salary for ${rec.monthYear}`);
  }


  function addRecurring() {
    const amount = numeric(form.recAmount);
    if (!form.recTitle || !amount) return;
    patch(current => ({
      recurringRules: [{
        id: uid(),
        title: form.recTitle,
        amount,
        category: form.recCategory || 'Bills',
        type: (form.recType as TxType) || 'expense',
        paymentMethod: form.recPay || 'Auto-Debit',
        frequency: (form.recFreq as Frequency) || 'monthly',
        dayOfMonth: clampDay(numeric(form.recDay || 1)),
        active: true,
        // New monthly rules add their entry by themselves on the due day; it can be turned off.
        autoAdd: ((form.recFreq as Frequency) || 'monthly') === 'monthly',
      }, ...current.recurringRules],
    }));
    setForm(current => ({ ...current, recTitle: '', recAmount: '', recDay: '', recCategory: '', recType: '', recPay: '', recFreq: '' }));
    showToast({
      title: 'Recurring Rule Added',
      message: `"${form.recTitle}" set to repeat monthly`,
      type: 'success',
    });
  }

  function generateRecurringForMonth() {
    const existing = new Set(state.transactions.map(t => `${t.title}-${t.date}-${t.amount}`));
    const generated = state.recurringRules
      .filter(rule => rule.active)
      .map(rule => {
        const date = `${currentMonth}-${String(rule.dayOfMonth).padStart(2, '0')}`;
        return { id: uid(), date, title: rule.title, amount: rule.amount, category: rule.category, type: rule.type, paymentMethod: rule.paymentMethod, notes: 'Generated recurring entry' };
      })
      .filter(tx => !existing.has(`${tx.title}-${tx.date}-${tx.amount}`));
    if (!generated.length) return Alert.alert('Planner', 'No new recurring entries for this month.');
    addTransactions(generated, `${generated.length} recurring entries generated`);
  }

  function toggleRecurring(id: string) {
    const rule = state.recurringRules.find(r => r.id === id);
    patch(current => ({ recurringRules: current.recurringRules.map(r => r.id === id ? { ...r, active: !r.active } : r) }));
    showToast({
      title: rule?.active ? 'Rule Paused' : 'Rule Resumed',
      message: `"${rule?.title}" is now ${rule?.active ? 'paused' : 'active'}`,
      type: 'info',
    });
  }

  function toggleRecurringAutoAdd(id: string) {
    const rule = state.recurringRules.find(r => r.id === id);
    if (!rule) return;
    const autoAdd = !rule.autoAdd;
    // Turned on after this month's due day, the entry is added right away, unless an entry with
    // the same title and amount is already in this month's hisab.
    patch(current => ({ recurringRules: current.recurringRules.map(r => (r.id === id ? { ...r, autoAdd } : r)) }));
    showToast({
      title: autoAdd ? 'Auto-add on' : 'Auto-add off',
      message: autoAdd
        ? `"${rule.title}" will be added to your hisab on day ${rule.dayOfMonth} every month`
        : `"${rule.title}" will no longer be added by itself`,
      type: 'info',
    });
  }

  function removeRecurring(id: string) {
    if (!id) return;
    markIdDeleted('recurringRules', id);
    setState(current => ({
      ...current,
      recurringRules: current.recurringRules.filter(rule => rule.id !== id),
    }));
    showToast({
      title: 'Deleted',
      message: 'Recurring rule removed',
      type: 'danger',
      duration: 1500,
    });
  }

  function addCreditCard() {
    const limit = numeric(form.cardLimit);
    if (!form.cardName || !limit) return;
    patch(current => ({
      creditCards: [{
        id: uid(),
        name: form.cardName,
        bank: form.cardBank || '',
        limit,
        statementDay: clampDay(numeric(form.cardStatement) || defaultBillDays(`${form.cardBank} ${form.cardName}`).statementDay),
        dueDay: clampDay(numeric(form.cardDue) || defaultBillDays(form.cardBank).dueDay),
        // What the bank shows as due today already includes earlier spends.
        currentOutstanding: numeric(form.cardOutstanding),
        duesSince: today(),
        billCycleSet: true,
      }, ...current.creditCards],
    }));
    setForm(current => ({ ...current, cardName: '', cardBank: '', cardLimit: '', cardOutstanding: '', cardStatement: '', cardDue: '' }));
    showToast({
      title: 'Card Saved',
      message: `Credit card "${form.cardName}" added`,
      type: 'success',
    });
  }

  /**
   * Pays a card bill from the bank: a transfer, so the bank balance and the card's dues go down
   * together and the spending is not counted a second time. Without an amount, pays all dues.
   */
  function recordCardPayment(card: CreditCard, amountArg?: number) {
    const dues = cardDuesMap[card.id] || 0;
    const amount = Math.round((amountArg ?? dues) * 100) / 100;
    if (!(amount > 0)) return Alert.alert('No card due', 'Nothing is due on this card right now.');
    const entry: Transaction = { id: uid(), date: today(), title: `Card payment - ${card.name}`, amount, category: 'Card Payment', type: 'transfer', paymentMethod: 'NetBanking', cardPaymentFor: card.id };
    deletedIdsRef.current.delete(entry.id);
    syncItemToCloud('transactions', entry);
    patch(current => ({ transactions: [entry, ...current.transactions] }));
    const left = Math.max(0, dues - amount);
    showToast({
      title: 'Card payment recorded',
      message: `${money(amount, state.currency)} paid to ${card.name}${left > 0 ? ` · ${money(left, state.currency)} still due` : ' · nothing due'}`,
      type: 'success',
    });
  }

  function removeCreditCard(id: string) {
    if (!id) return;
    // Unpaid spends on a card are not cut from the balance yet; without the card they would be.
    const due = cardDuesMap[id] || 0;
    if (due > 0) {
      Alert.alert('Card still has dues', `${money(due, state.currency)} is still due on this card. Pay the bill first (Loans & EMIs → Pay bill), then delete the card.`);
      return;
    }
    markIdDeleted('creditCards', id);
    setState(current => ({
      ...current,
      creditCards: current.creditCards.filter(card => card.id !== id),
    }));
    showToast({
      title: 'Deleted',
      message: 'Credit card removed',
      type: 'danger',
      duration: 1500,
    });
  }

  function addGoal() {
    const targetAmount = numeric(form.goalTarget);
    if (!form.goalName || !targetAmount) return;
    const currentAmount = Math.min(targetAmount, numeric(form.goalCurrent));
    patch(current => ({
      savingsGoals: [{
        id: uid(),
        name: form.goalName,
        targetAmount,
        currentAmount,
        targetDate: form.goalDate || '',
        monthlyContribution: numeric(form.goalMonthly),
        status: currentAmount >= targetAmount ? 'completed' : 'active',
      }, ...current.savingsGoals],
    }));
    setForm(current => ({ ...current, goalName: '', goalTarget: '', goalCurrent: '', goalMonthly: '', goalDate: '' }));
    showToast({
      title: 'Goal Created',
      message: `Savings goal "${form.goalName}" created`,
      type: 'success',
    });
  }

  function contributeGoal(goal: SavingsGoal) {
    const amount = goal.monthlyContribution || Math.max(1, Math.round(goal.targetAmount * 0.05));
    const currentAmount = Math.min(goal.targetAmount, goal.currentAmount + amount);
    patch(current => ({
      savingsGoals: current.savingsGoals.map(g => g.id === goal.id ? { ...g, currentAmount, status: currentAmount >= g.targetAmount ? 'completed' : 'active' } : g),
      transactions: [{ id: uid(), date: today(), title: `Goal contribution - ${goal.name}`, amount, category: 'Investment', type: 'investment', paymentMethod: 'UPI', link: { kind: 'goal', id: goal.id } }, ...current.transactions],
    }));
    showToast({
      title: 'Contributed',
      message: `Added ${money(amount, state.currency)} to ${goal.name}`,
      type: 'success',
    });
  }

  function removeGoal(id: string) {
    const goal = state.savingsGoals.find(g => g.id === id);
    if (goal) confirmRecordRemoval('goal', 'savingsGoals', goal, `goal "${goal.name}"`);
  }

  function buildBackup() {
    // The share sheet can send this anywhere, so the lock PIN and personal API key stay behind.
    const { securityPin: _pin, groqKey: _groqKey, ...exportable } = state;
    const text = JSON.stringify(exportable, null, 2);
    setBackupText(text);
    Share.share({ title: 'Daily Hisab Backup', message: text }).catch(() => undefined);
  }

  function importBackup() {
    try {
      const next = migrateState(JSON.parse(importText));
      // Keep this phone's own lock and keys; a backup must not replace or remove them.
      setState(current => ({
        ...next,
        pinEnabled: current.pinEnabled,
        securityPin: current.securityPin,
        pinNeedsUpdate: current.pinNeedsUpdate,
        biometricEnabled: current.biometricEnabled,
        groqKey: current.groqKey || next.groqKey,
      }));
      setImportText('');
      showToast({
        title: 'Restored',
        message: 'Backup restored on this mobile app',
        type: 'success',
      });
    } catch {
      Alert.alert('Import failed', 'Paste a valid Daily Hisab JSON backup.');
    }
  }

  function shareTransactionsCsv() {
    const rows = [
      ['Date', 'Description', 'Category', 'Payment Method', 'Type', 'Amount', 'Notes'],
      ...txs.map(tx => [tx.date, tx.title, tx.category, tx.paymentMethod, tx.type, tx.amount, tx.notes || '']),
    ];
    const message = rows.map(row => row.map(csvCell).join(',')).join('\n');
    Share.share({ title: `Daily Hisab CSV ${currentMonth}`, message }).catch(() => undefined);
  }

  function shareMerchantReport() {
    const byMerchant = txs.reduce<Record<string, { count: number; amount: number; category: string }>>((acc, tx) => {
      const key = tx.title.trim() || tx.category;
      const current = acc[key] || { count: 0, amount: 0, category: tx.category };
      acc[key] = { count: current.count + 1, amount: current.amount + tx.amount, category: tx.category };
      return acc;
    }, {});
    const rows = [
      ['Merchant/Title', 'Category', 'Transactions', 'Amount'],
      ...Object.entries(byMerchant)
        .sort((a, b) => b[1].amount - a[1].amount)
        .map(([title, item]) => [title, item.category, item.count, item.amount]),
    ];
    Share.share({ title: `Merchant Report ${currentMonth}`, message: rows.map(row => row.map(csvCell).join(',')).join('\n') }).catch(() => undefined);
  }

  function shareYearlyReport() {
    const year = currentMonth.slice(0, 4);
    const rows = Array.from({ length: 12 }, (_, index) => {
      const month = `${year}-${String(index + 1).padStart(2, '0')}`;
      const t = monthSummary(ledger, month).totals;
      return [month, t.income, t.expense, t.investment, t.emi, netOf(t)];
    });
    const message = [['Month', 'Income', 'Expense', 'Investment', 'EMI', 'Balance'], ...rows]
      .map(row => row.map(csvCell).join(','))
      .join('\n');
    Share.share({ title: `Wellth Hisab Yearly Report ${year}`, message }).catch(() => undefined);
  }

  function addSplitExpense() {
    const amount = numeric(form.splitAmount);
    const people = String(form.splitPeople || '').split(',').map((person: string) => person.trim()).filter(Boolean);
    const title = String(form.splitTitle || '').trim();
    if (!title || !amount || !people.length) return Alert.alert('Split details missing', 'Add title, amount and people.');
    // Shares add up exactly to the bill; the payer's own share absorbs any extra paisa.
    const [, ...friendShares] = splitEvenly(amount, people.length + 1);
    const date = form.splitDate || today();
    const transaction: Transaction = {
      id: uid(),
      date,
      title,
      amount,
      category: form.splitCategory || 'Food',
      type: 'expense',
      paymentMethod: form.splitPayment || 'UPI',
      notes: `Split with ${people.join(', ')}`,
    };
    const debts: DebtRecord[] = people.map((person: string, index: number) => ({
      id: uid(),
      personName: person,
      type: 'lent',
      amount: friendShares[index],
      settledAmount: 0,
      date,
      notes: `Share for ${title}`,
      status: 'pending',
    }));
    patch(current => ({ transactions: [transaction, ...current.transactions], debts: [...debts, ...current.debts] }));
    setForm(current => ({ ...current, splitTitle: '', splitAmount: '', splitPeople: '', splitDate: '', splitCategory: '', splitPayment: '' }));
    showToast({
      title: 'Split Created',
      message: `Split of ${money(amount, state.currency)} saved with ${people.length} friends`,
      type: 'success',
    });
  }

  function setMonth(monthYear: string) {
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(monthYear)) setCurrentMonth(monthYear);
  }

  function shiftMonth(delta: number) {
    const [year, month] = currentMonth.split('-').map(Number);
    const date = new Date(year, month - 1 + delta, 1);
    setCurrentMonth(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`);
  }

  return { addSalary, updateSalary, addSalaryRecord, creditSalary, removeSalary, addRecurring, generateRecurringForMonth, toggleRecurring, toggleRecurringAutoAdd, removeRecurring, addCreditCard, recordCardPayment, removeCreditCard, addGoal, contributeGoal, removeGoal, buildBackup, importBackup, shareTransactionsCsv, shareMerchantReport, shareYearlyReport, addSplitExpense, setMonth, shiftMonth };
}
