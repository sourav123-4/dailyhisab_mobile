import type { DebtPayment, DebtRecord, DebtStatus, HisabState, SalaryRecord, Transaction, TxLink } from '../types';
import { fromPaise, toPaise } from './money';

/**
 * Entries in Daily Hisab and the records they belong to (udhar, loans, investments, salary, goals)
 * stay in step: deleting or changing an entry updates its record, and deleting a record can remove
 * its entries.
 */

const sum = (values: number[]) => fromPaise(values.reduce((t, v) => t + toPaise(v), 0));

export const debtTxTitle = (debt: Pick<DebtRecord, 'type' | 'personName'>) =>
  `${debt.type === 'lent' ? 'Lent to' : 'Borrowed from'} ${debt.personName}`;

/**
 * Repayments of a record. Records saved before payment history existed only carry a total,
 * which is shown as one payment so the numbers still add up.
 */
export const debtPayments = (debt: DebtRecord): DebtPayment[] => {
  if (debt.payments) return debt.payments;
  return debt.settledAmount > 0 ? [{ id: `${debt.id}_legacy`, date: debt.date, amount: debt.settledAmount }] : [];
};

export const withDebtTotals = (debt: DebtRecord): DebtRecord => {
  const payments = debtPayments(debt);
  const settledAmount = Math.min(debt.amount, sum(payments.map(p => p.amount)));
  const status: DebtStatus = settledAmount >= debt.amount ? 'settled' : settledAmount > 0 ? 'partially_paid' : 'pending';
  return { ...debt, payments, settledAmount, status };
};

/** The ledger entry addDebt created before records stored its id. */
export const findLegacyDebtTx = (debt: DebtRecord, transactions: readonly Transaction[]) =>
  transactions.find(tx => tx.title === debtTxTitle(debt) && Number(tx.amount) === Number(debt.amount) && tx.date === debt.date);

/** The salary entry made before entries carried a link: same title, amount and day. */
const isLegacySalaryTx = (s: SalaryRecord, tx: Transaction) =>
  s.status === 'credited' && tx.type === 'income' && tx.title === `Salary - ${s.company}` && Number(tx.amount) === Number(s.netAmount) && tx.date === s.receivedDate;

/** The record an entry belongs to: its link, or for older udhar entries, the ids the record kept. */
export function linkOf(tx: Transaction, state: Pick<HisabState, 'debts'>): TxLink | null {
  if (tx.link) return tx.link;
  for (const d of state.debts || []) {
    if (d.txId === tx.id) return { kind: 'debt', id: d.id };
    const p = (d.payments || []).find(x => x.txId === tx.id);
    if (p) return { kind: 'debtPayment', id: d.id, sub: p.id };
  }
  return null;
}

export type RecordKind = 'debt' | 'loan' | 'investment' | 'salary' | 'goal';

/** Every entry a record made in Daily Hisab (linked ones, plus older ones known by id or exact match). */
export function entriesOfRecord(kind: RecordKind, record: { id: string }, transactions: readonly Transaction[]): Transaction[] {
  const ids = new Set<string>();
  if (kind === 'debt') {
    const d = record as DebtRecord;
    const main = d.txId || findLegacyDebtTx(d, transactions)?.id;
    if (main) ids.add(main);
    for (const p of d.payments || []) if (p.txId) ids.add(p.txId);
  }
  return transactions.filter(tx =>
    tx.link?.id === record.id || ids.has(tx.id) || (kind === 'salary' && !tx.link && isLegacySalaryTx(record as SalaryRecord, tx)));
}

export type RecordUpdate = {
  /** Records to save, as a state patch. */
  patch: Partial<Pick<HisabState, 'debts' | 'loans' | 'investments' | 'salary' | 'savingsGoals'>>;
  /** Other entries that go with it (an udhar's repayments when the udhar entry is deleted). */
  removeTxIds: string[];
  /** Records deleted, to remove from the cloud too. */
  deleted: { collection: 'debts'; id: string }[];
  /** The entry's new link (an EMI's principal after its amount changed). */
  link?: TxLink;
  message: string;
  /** Set when the change cannot be made; nothing should be saved. */
  error?: string;
};

const none = (message = ''): RecordUpdate => ({ patch: {}, removeTxIds: [], deleted: [], message });

/**
 * What deleting an entry (newAmount null) or changing its amount does to the record it belongs to.
 * Null when the entry belongs to no record.
 */
export function recordUpdateForEntry(state: HisabState, tx: Transaction, newAmount: number | null, money: (n: number) => string = String): RecordUpdate | null {
  const link = linkOf(tx, state);
  if (!link) return null;
  const old = Number(tx.amount) || 0;
  const delta = newAmount === null ? -old : newAmount - old;
  const entryDelta = delta;

  switch (link.kind) {
    case 'debt': {
      const debt = state.debts.find(d => d.id === link.id);
      if (!debt) return null;
      if (newAmount === null) {
        const paymentTxs = (debt.payments || []).map(p => p.txId).filter((id): id is string => !!id && id !== tx.id);
        return {
          patch: { debts: state.debts.filter(d => d.id !== debt.id) },
          removeTxIds: paymentTxs,
          deleted: [{ collection: 'debts', id: debt.id }],
          message: `Udhar with ${debt.personName} removed too${paymentTxs.length ? `, with its ${paymentTxs.length} repayment${paymentTxs.length > 1 ? 's' : ''}` : ''}.`,
        };
      }
      if (newAmount < (debt.settledAmount || 0)) {
        return { ...none(), error: `${money(debt.settledAmount)} has already been paid back on this udhar. Delete a repayment first.` };
      }
      return {
        ...none(`Udhar with ${debt.personName} is now ${money(newAmount)}.`),
        patch: { debts: state.debts.map(d => (d.id === debt.id ? withDebtTotals({ ...d, amount: newAmount }) : d)) },
      };
    }
    case 'debtPayment': {
      const debt = state.debts.find(d => d.id === link.id);
      if (!debt) return null;
      const payments = debtPayments(debt);
      if (newAmount === null) {
        return {
          ...none(`Repayment removed from ${debt.personName}'s udhar.`),
          patch: { debts: state.debts.map(d => (d.id === debt.id ? withDebtTotals({ ...d, payments: payments.filter(p => p.id !== link.sub) }) : d)) },
        };
      }
      const others = sum(payments.filter(p => p.id !== link.sub).map(p => p.amount));
      if (newAmount + others > debt.amount) {
        return { ...none(), error: `Only ${money(Math.max(0, debt.amount - others))} is left on ${debt.personName}'s udhar.` };
      }
      return {
        ...none(`${debt.personName}'s udhar updated.`),
        patch: { debts: state.debts.map(d => (d.id === debt.id ? withDebtTotals({ ...d, payments: payments.map(p => (p.id === link.sub ? { ...p, amount: newAmount } : p)) }) : d)) },
      };
    }
    case 'salary': {
      const rec = state.salary.find(s => s.id === link.id);
      if (!rec) return null;
      return {
        ...none(newAmount === null ? `${rec.company} salary for ${rec.monthYear} marked not received.` : `${rec.company} salary updated.`),
        patch: {
          salary: state.salary.map(s => (s.id !== rec.id ? s : newAmount === null
            ? { ...s, status: 'pending' as const, receivedDate: '' }
            : { ...s, netAmount: newAmount, grossAmount: Math.max(s.grossAmount || 0, newAmount + (s.deductions || 0)) })),
        },
      };
    }
    case 'investment': {
      const inv = state.investments.find(i => i.id === link.id);
      if (!inv) return null;
      // Money taken out of a savings box is an income entry: deleting it puts the money back in.
      const delta = tx.type === 'income' ? -entryDelta : entryDelta;
      return {
        ...none(`${inv.name} updated.`),
        patch: {
          investments: state.investments.map(i => (i.id !== inv.id ? i : {
            ...i,
            totalInvested: Math.max(0, sum([i.totalInvested || 0, delta])),
            currentValue: Math.max(0, sum([i.currentValue || 0, delta])),
          })),
        },
      };
    }
    case 'goal': {
      const goal = state.savingsGoals.find(g => g.id === link.id);
      if (!goal) return null;
      return {
        ...none(`${goal.name} updated.`),
        patch: {
          savingsGoals: state.savingsGoals.map(g => {
            if (g.id !== goal.id) return g;
            const currentAmount = Math.min(g.targetAmount, Math.max(0, sum([g.currentAmount, delta])));
            return { ...g, currentAmount, status: currentAmount >= g.targetAmount ? ('completed' as const) : ('active' as const) };
          }),
        },
      };
    }
    case 'loanEmi': {
      const loan = state.loans.find(l => l.id === link.id);
      if (!loan) return null;
      const principal = link.principal ?? old;
      const newPrincipal = newAmount === null ? 0 : Math.max(0, sum([principal, delta]));
      const remaining = Math.max(0, sum([loan.remainingAmount, principal, -newPrincipal]));
      return {
        ...none(newAmount === null ? `${money(principal)} added back to ${loan.name}.` : `${loan.name} updated.`),
        patch: { loans: state.loans.map(l => (l.id === loan.id ? { ...l, remainingAmount: remaining, status: remaining > 0 ? ('Active' as const) : ('Paid Off' as const) } : l)) },
        ...(newAmount === null ? {} : { link: { ...link, principal: newPrincipal } }),
      };
    }
    default:
      return null;
  }
}
