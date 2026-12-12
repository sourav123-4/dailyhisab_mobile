import { Alert } from 'react-native';
import { DebtPayment, DebtRecord, DebtType, Investment, Loan, Transaction, TxType } from '../../types';
import { isBoxWithdrawal, isSavingsBox, RD_CATEGORY, SAVINGS_BOX_CATEGORY } from '../../utils/investmentEntry';
import { emiSplit } from '../../utils/loanMath';
import { debtPayments, debtTxTitle, entriesOfRecord, findLegacyDebtTx, withDebtTotals, type RecordKind } from '../../utils/links';
import { netOf, summariseLedger } from '../../utils/ledger';
import { uid, today, numeric, DebtEdit, clampDay, money } from './helpers';
import type { Stage4 } from './hisab';

export function useHisabRecords(h: Stage4) {
  const { cardsSince, currentMonth, deletedIdsRef, form, markIdDeleted, patch, setForm, setState, showToast, state, syncItemToCloud, withActionLoader } = h;
  function addDebt(payload?: {
    personName: string;
    type?: 'lent' | 'borrowed';
    amount: number | string;
    dueDate?: string;
    notes?: string;
    interestRate?: number;
  }) {
    const personName = (payload?.personName || form.debtPerson || '').trim();
    const amount = numeric(payload?.amount || form.debtAmount);
    if (!personName || !amount) {
      Alert.alert('Missing Details', 'Please enter a valid person name and amount.');
      return;
    }
    const debtType: DebtType = (payload?.type || (form.debtType as DebtType) || 'lent');
    const txId = uid();
    const debt: DebtRecord = {
      id: uid(),
      txId,
      payments: [],
      personName,
      type: debtType,
      amount,
      settledAmount: 0,
      date: today(),
      dueDate: payload?.dueDate || form.debtDueDate || form.debtDue || '',
      notes: payload?.notes || form.debtNotes || '',
      status: 'pending',
      ...(payload?.interestRate ? { interestRate: payload.interestRate } : {}),
    };
    const txType: TxType = debt.type === 'lent' ? 'expense' : 'income';
    withActionLoader('Saving udhar...', () => {
      patch(current => ({
        debts: [debt, ...current.debts],
        transactions: [
          {
            id: txId,
            date: today(),
            title: debtTxTitle(debt),
            amount,
            category: 'Others',
            type: txType,
            paymentMethod: 'Cash',
            link: { kind: 'debt', id: debt.id },
          },
          ...current.transactions,
        ],
      }));
    }, {
      title: 'Udhar Recorded',
      message: `${debt.type === 'lent' ? 'Lent' : 'Borrowed'} ${money(amount, state.currency)} with ${debt.personName}`,
      type: 'success',
    });
    setForm(current => ({ ...current, debtPerson: '', debtAmount: '', debtNotes: '', debtDue: '', debtDueDate: '', debtType: '' }));
  }

  /** Records a full or partial repayment, with its own ledger entry. */
  function settleDebt(id: string, amount: number, details?: { date?: string; note?: string }) {
    const debt = state.debts.find(d => d.id === id);
    const value = Math.round(numeric(amount) * 100) / 100;
    if (!debt || !(value > 0)) return;
    const remaining = Math.max(0, debt.amount - (debt.settledAmount || 0));
    const paid = Math.min(value, remaining);
    if (!(paid > 0)) return;
    const date = details?.date || today();
    const txId = uid();
    const payment: DebtPayment = { id: uid(), date, amount: paid, note: details?.note?.trim() || undefined, txId };
    const txType: TxType = debt.type === 'lent' ? 'income' : 'expense';
    patch(current => ({
      debts: current.debts.map(d => (d.id === id ? withDebtTotals({ ...d, payments: [...debtPayments(d), payment] }) : d)),
      transactions: [
        {
          id: txId,
          date,
          title: `${debt.type === 'lent' ? 'Received from' : 'Paid back'} ${debt.personName}`,
          amount: paid,
          category: 'Others',
          type: txType,
          paymentMethod: 'UPI',
          notes: payment.note,
          link: { kind: 'debtPayment', id: debt.id, sub: payment.id },
        },
        ...current.transactions,
      ],
    }));
    const left = remaining - paid;
    showToast({
      title: left > 0 ? 'Payment recorded' : 'Fully settled',
      message: left > 0
        ? `${money(paid, state.currency)} from ${debt.personName}. ${money(left, state.currency)} still pending.`
        : `${debt.personName}'s udhar is fully settled.`,
      type: 'success',
    });
  }

  /** Edits a record; the original ledger entry is updated to match. */
  function updateDebt(id: string, changes: DebtEdit) {
    const debt = state.debts.find(d => d.id === id);
    if (!debt) return;
    const personName = changes.personName?.trim() || debt.personName;
    const amount = changes.amount !== undefined ? numeric(changes.amount) : debt.amount;
    if (!personName || !(amount > 0)) {
      Alert.alert('Missing Details', 'Please enter a valid person name and amount.');
      return;
    }
    const alreadyPaid = debt.settledAmount || 0;
    if (amount < alreadyPaid) {
      Alert.alert(
        'Amount too low',
        `${money(alreadyPaid, state.currency)} has already been paid back. Delete a payment first if it was added by mistake.`
      );
      return;
    }
    const next = withDebtTotals({
      ...debt,
      personName,
      amount,
      type: changes.type || debt.type,
      dueDate: changes.dueDate ?? debt.dueDate,
      notes: changes.notes ?? debt.notes,
      interestRate: changes.interestRate !== undefined ? changes.interestRate || undefined : debt.interestRate,
    });
    const linkedTxId = debt.txId || findLegacyDebtTx(debt, state.transactions)?.id;
    patch(current => ({
      debts: current.debts.map(d => (d.id === id ? { ...next, txId: linkedTxId || d.txId } : d)),
      transactions: linkedTxId
        ? current.transactions.map(tx =>
            tx.id === linkedTxId
              ? { ...tx, title: debtTxTitle(next), amount, type: next.type === 'lent' ? 'expense' : 'income' }
              : tx
          )
        : current.transactions,
    }));
    showToast({ title: 'Udhar updated', message: `${personName} · ${money(amount, state.currency)}`, type: 'success' });
  }

  /** Undoes a repayment added by mistake, along with its ledger entry. */
  function removeDebtPayment(debtId: string, paymentId: string) {
    const debt = state.debts.find(d => d.id === debtId);
    const payment = debt ? debtPayments(debt).find(p => p.id === paymentId) : undefined;
    if (!debt || !payment) return;
    if (payment.txId) markIdDeleted('transactions', payment.txId);
    patch(current => ({
      debts: current.debts.map(d =>
        d.id === debtId ? withDebtTotals({ ...d, payments: debtPayments(d).filter(p => p.id !== paymentId) }) : d
      ),
      transactions: payment.txId ? current.transactions.filter(tx => tx.id !== payment.txId) : current.transactions,
    }));
    showToast({ title: 'Payment removed', message: `${money(payment.amount, state.currency)} removed from ${debt.personName}`, type: 'danger', duration: 1800 });
  }

  /**
   * Deleting a record that made entries in Daily Hisab asks whether to remove them too: remove them
   * when the record was a mistake (the balance is put back), keep them when the money really moved.
   */
  function confirmRecordRemoval(kind: RecordKind, collection: 'debts' | 'loans' | 'investments' | 'salary' | 'savingsGoals', record: { id: string }, label: string) {
    const entries = entriesOfRecord(kind, record, state.transactions);
    const remove = (withEntries: boolean) => {
      markIdDeleted(collection, record.id);
      const gone = new Set(withEntries ? entries.map(t => t.id) : []);
      gone.forEach(id => markIdDeleted('transactions', id));
      setState(current => ({
        ...current,
        [collection]: (current[collection] as { id: string }[]).filter(r => r.id !== record.id),
        transactions: gone.size ? current.transactions.filter(t => !gone.has(t.id)) : current.transactions,
      }));
      showToast({
        title: 'Deleted',
        message: gone.size ? `${label} and its ${gone.size} ${gone.size === 1 ? 'entry' : 'entries'} removed` : `${label} removed`,
        type: 'danger',
        duration: 1800,
      });
    };
    if (!entries.length) {
      Alert.alert(`Delete ${label}?`, 'This cannot be undone.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => remove(false) },
      ]);
      return;
    }
    const effect = netOf(summariseLedger(entries, cardsSince).allTime);
    const balance = effect > 0
      ? `your balance goes down by ${money(effect, state.currency)}`
      : effect < 0 ? `your balance goes up by ${money(-effect, state.currency)}` : 'your balance stays the same';
    Alert.alert(
      `Delete ${label}?`,
      `It has ${entries.length} ${entries.length === 1 ? 'entry' : 'entries'} in Daily Hisab. If it was added by mistake, remove them too (${balance}). If the money really moved, keep them.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Keep entries', onPress: () => remove(false) },
        { text: 'Remove entries', style: 'destructive', onPress: () => remove(true) },
      ],
    );
  }

  function removeDebt(id: string) {
    const debt = state.debts.find(d => d.id === id);
    if (debt) confirmRecordRemoval('debt', 'debts', debt, `udhar with ${debt.personName}`);
  }

  /**
   * Adds a holding. With deductNow (the default for a new amount), the amount invested is also
   * recorded as an investment entry today, so it comes out of the month's money and the balance.
   */
  function addInvestment(customPayload?: Partial<Investment> & { deductNow?: boolean }) {
    const name = customPayload?.name || form.invName;
    const totalInvested = customPayload ? (customPayload.totalInvested || 0) : numeric(form.invInvested || form.invCurrent);
    const currentValue = customPayload ? (customPayload.currentValue || totalInvested) : numeric(form.invCurrent || form.invInvested);
    const monthlySip = customPayload ? (customPayload.monthlySip || 0) : numeric(form.invSip);
    if (!name) return;
    const inv: Investment = {
      id: uid(),
      name,
      category: (customPayload?.category || form.invCategory) || 'Mutual Fund',
      type: (customPayload?.type || form.invType) || 'SIP',
      monthlySip,
      totalInvested,
      currentValue,
      platform: (customPayload?.platform !== undefined ? customPayload.platform : form.invPlatform) || '',
      status: ((customPayload?.status || form.invStatus) as 'active' | 'completed' | 'matured') || 'active',
      startDate: customPayload?.startDate || today(),
      ...(customPayload?.interestRate ? { interestRate: customPayload.interestRate } : {}),
      ...(customPayload?.tenureMonths ? { tenureMonths: customPayload.tenureMonths } : {}),
      ...(customPayload?.targetAmount ? { targetAmount: customPayload.targetAmount } : {}),
    };
    // A savings box holds exactly what was put in: no SIP, no interest, value = money inside.
    if (isSavingsBox(inv)) {
      inv.monthlySip = 0;
      inv.currentValue = inv.totalInvested;
      inv.type = 'Savings';
    }
    const deduct = customPayload?.deductNow !== false && totalInvested > 0;
    if (deduct && monthlySip > 0) inv.lastPaidMonth = today().slice(0, 7);
    const short = inv.category.match(/\((FD|RD)\)/)?.[1] || (inv.type === 'SIP' ? 'SIP' : 'Investment');
    const entry: Transaction | null = deduct
      ? { id: uid(), date: today(), title: `${short} - ${inv.name}`, amount: totalInvested, category: 'Investment', type: 'investment', paymentMethod: 'NetBanking', notes: 'Paid when the investment was added', link: { kind: 'investment', id: inv.id } }
      : null;
    if (entry) {
      deletedIdsRef.current.delete(entry.id);
      syncItemToCloud('transactions', entry);
    }
    patch(current => ({
      investments: [inv, ...current.investments],
      ...(entry ? { transactions: [entry, ...current.transactions] } : {}),
    }));
    setForm(current => ({ ...current, invName: '', invCurrent: '', invInvested: '', invSip: '', invType: '', invCategory: '', invPlatform: '' }));
    showToast({
      title: 'Investment Added',
      message: entry ? `${inv.name} added · ${money(totalInvested, state.currency)} taken from your balance` : `${inv.name} added to portfolio`,
      type: 'success',
    });
  }

  /** Puts money into a savings box: cut from the balance, linked to the box. */
  function addToBox(inv: Investment, amount: number) {
    const value = Math.round(numeric(amount) * 100) / 100;
    if (!(value > 0)) return;
    const entry: Transaction = { id: uid(), date: today(), title: `Put in ${inv.name}`, amount: value, category: 'Investment', type: 'investment', paymentMethod: 'Cash', link: { kind: 'investment', id: inv.id } };
    syncItemToCloud('transactions', entry);
    patch(current => ({
      investments: current.investments.map(i => (i.id === inv.id ? { ...i, totalInvested: (i.totalInvested || 0) + value, currentValue: (i.currentValue || 0) + value } : i)),
      transactions: [entry, ...current.transactions],
    }));
    const now = (inv.currentValue || 0) + value;
    showToast({
      title: 'Saved in the box',
      message: `${money(value, state.currency)} put in ${inv.name} · now ${money(now, state.currency)}${inv.targetAmount ? ` of ${money(inv.targetAmount, state.currency)}` : ''}`,
      type: 'success',
    });
  }

  /** Takes money out of a savings box: back into the balance, linked to the box. */
  function takeFromBox(inv: Investment, amount: number) {
    const inside = inv.currentValue || 0;
    const value = Math.min(inside, Math.round(numeric(amount) * 100) / 100);
    if (!(value > 0)) {
      Alert.alert('Box is empty', `There is nothing in ${inv.name} to take out.`);
      return;
    }
    const entry: Transaction = { id: uid(), date: today(), title: `Taken from ${inv.name}`, amount: value, category: SAVINGS_BOX_CATEGORY, type: 'income', paymentMethod: 'Cash', link: { kind: 'investment', id: inv.id } };
    syncItemToCloud('transactions', entry);
    patch(current => ({
      investments: current.investments.map(i => (i.id === inv.id ? { ...i, totalInvested: Math.max(0, (i.totalInvested || 0) - value), currentValue: Math.max(0, (i.currentValue || 0) - value) } : i)),
      transactions: [entry, ...current.transactions],
    }));
    showToast({ title: 'Taken out', message: `${money(value, state.currency)} back in your balance · ${money(inside - value, state.currency)} left in ${inv.name}`, type: 'success' });
  }

  /**
   * Money taken out of a savings box in Quick add / voice ("gullak se 500 nikala", "took 500 from
   * savings box") goes back into the balance and comes off the box.
   */
  function applyBoxWithdrawals(entries: Transaction[]): Transaction[] {
    const boxes = state.investments.filter(isSavingsBox);
    if (!boxes.length) return entries;
    const useNotes = entries.length === 1;
    const rest: Transaction[] = [];
    for (const tx of entries) {
      const text = useNotes ? tx.notes || tx.title : tx.title;
      if (!isBoxWithdrawal(text)) {
        rest.push(tx);
        continue;
      }
      const lower = text.toLowerCase();
      const box = boxes.find(b => b.name.toLowerCase().split(/\s+/).some(w => w.length > 2 && !['box', 'savings', 'saving'].includes(w) && lower.includes(w))) || boxes[0];
      takeFromBox(box, tx.amount);
    }
    return rest;
  }

  function paySip(inv: Investment) {
    const amount = inv.monthlySip || 0;
    if (!amount) return Alert.alert('SIP amount missing', 'Add a monthly SIP amount first.');
    const thisMonth = currentMonth || today().slice(0, 7);
    patch(current => ({
      investments: current.investments.map(item => item.id === inv.id ? { ...item, totalInvested: (item.totalInvested || 0) + amount, currentValue: (item.currentValue || 0) + amount, lastPaidMonth: thisMonth } : item),
      transactions: [{ id: uid(), date: today(), title: `${inv.category === RD_CATEGORY ? 'RD' : 'SIP'} - ${inv.name}`, amount, category: 'Investment', type: 'investment', paymentMethod: 'Auto-Debit', link: { kind: 'investment', id: inv.id } }, ...current.transactions],
    }));
    showToast({
      title: inv.category === RD_CATEGORY ? 'RD deposit recorded' : 'SIP Recorded',
      message: `${inv.category === RD_CATEGORY ? 'RD deposit' : 'SIP installment'} of ${money(amount, state.currency)} logged for ${thisMonth}`,
      type: 'success',
    });
  }

  function removeInvestment(id: string) {
    const inv = state.investments.find(i => i.id === id);
    if (inv) confirmRecordRemoval('investment', 'investments', inv, inv.name);
  }


  /**
   * Adds a loan. With creditToBalance, the loan amount received is recorded today as income (for a
   * personal loan paid into your account); a home or car loan paid to the seller leaves it off.
   */
  function addLoan(customPayload?: Partial<Loan> & { creditToBalance?: boolean }) {
    const name = customPayload?.name || form.loanName;
    const remaining = customPayload ? (customPayload.remainingAmount || 0) : numeric(form.loanRemaining);
    const principal = customPayload ? (customPayload.totalPrincipal || remaining) : Math.max(numeric(form.loanPrincipal || form.loanRemaining), remaining);
    if (!name || !remaining) return;
    const newLoan: Loan = {
      id: uid(),
      name,
      lender: (customPayload?.lender !== undefined ? customPayload.lender : form.loanLender) || '',
      totalPrincipal: principal,
      remainingAmount: remaining,
      monthlyEmi: customPayload?.monthlyEmi !== undefined ? customPayload.monthlyEmi : numeric(form.loanEmi),
      interestRate: customPayload?.interestRate !== undefined ? customPayload.interestRate : numeric(form.loanRate),
      emiDay: clampDay(customPayload?.emiDay !== undefined ? customPayload.emiDay : numeric(form.loanDay || 5)),
      status: 'Active',
      ...(customPayload?.tenureMonths ? { tenureMonths: customPayload.tenureMonths } : {}),
      startDate: customPayload?.startDate || today(),
    };
    const credit = customPayload?.creditToBalance
      ? { id: uid(), date: today(), title: `Loan received - ${name}`, amount: principal, category: 'Income', type: 'income' as TxType, paymentMethod: 'NetBanking', notes: 'Loan amount paid into my account', link: { kind: 'loan' as const, id: newLoan.id } }
      : null;
    if (credit) {
      deletedIdsRef.current.delete(credit.id);
      syncItemToCloud('transactions', credit);
    }
    patch(current => ({
      loans: [newLoan, ...current.loans],
      ...(credit ? { transactions: [credit, ...current.transactions] } : {}),
    }));
    setForm(current => ({ ...current, loanName: '', loanLender: '', loanRemaining: '', loanPrincipal: '', loanEmi: '', loanRate: '', loanDay: '' }));
    showToast({
      title: 'Loan Added',
      message: `${name} saved with ${money(newLoan.monthlyEmi, state.currency)} EMI`,
      type: 'success',
    });
  }

  /** What an EMI of `amount` does to a loan: with a rate, only the principal part reduces the balance. */
  function emiEffect(loan: Loan, amount: number) {
    const rate = Number(loan.interestRate) || 0;
    const split = rate > 0 ? emiSplit(loan.remainingAmount, rate, amount) : { interest: 0, principal: Math.min(loan.remainingAmount, amount) };
    const remaining = Math.max(0, loan.remainingAmount - split.principal);
    return { split, remaining, paidOff: remaining <= 0 };
  }

  function payEmi(loan: Loan) {
    const rate = Number(loan.interestRate) || 0;
    const balanceWithInterest = loan.remainingAmount + (rate > 0 ? Math.round((loan.remainingAmount * rate) / 1200) : 0);
    const paid = Math.min(balanceWithInterest, loan.monthlyEmi || loan.remainingAmount);
    const { split, remaining, paidOff } = emiEffect(loan, paid);
    patch(current => ({
      loans: current.loans.map(l => l.id === loan.id ? { ...l, remainingAmount: remaining, status: paidOff ? 'Paid Off' : 'Active' } : l),
      transactions: [{ id: uid(), date: today(), title: `EMI - ${loan.name}`, amount: paid, category: 'EMI', type: 'emi', paymentMethod: 'Auto-Debit', link: { kind: 'loanEmi', id: loan.id, principal: split.principal }, notes: split.interest ? `Interest ${money(split.interest, state.currency)} · principal ${money(split.principal, state.currency)}` : undefined }, ...current.transactions],
    }));
    showToast({
      title: paidOff ? 'Loan paid off 🎉' : 'EMI Paid',
      message: split.interest
        ? `${money(paid, state.currency)} for ${loan.name}: ${money(split.interest, state.currency)} interest + ${money(split.principal, state.currency)} principal`
        : `Recorded ${money(paid, state.currency)} payment for ${loan.name}`,
      type: 'success',
    });
  }

  return { addDebt, settleDebt, updateDebt, removeDebtPayment, confirmRecordRemoval, removeDebt, addInvestment, addToBox, takeFromBox, applyBoxWithdrawals, paySip, removeInvestment, addLoan, emiEffect, payEmi };
}
