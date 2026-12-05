import { entriesOfRecord, linkOf, recordUpdateForEntry } from '../links';
import type { DebtRecord, HisabState, Investment, Loan, SalaryRecord, Transaction } from '../../types';

const tx = (over: Partial<Transaction>): Transaction => ({ id: 't', date: '2026-12-05', title: 'x', amount: 0, category: 'Others', type: 'expense', paymentMethod: 'UPI', ...over });
const debt: DebtRecord = {
  id: 'd1', personName: 'Rahul', type: 'lent', amount: 2000, settledAmount: 500, date: '2026-12-01', status: 'partially_paid', txId: 'tLend',
  payments: [{ id: 'p1', date: '2026-12-03', amount: 500, txId: 'tPay' }],
};
const loan: Loan = { id: 'L1', name: 'SBI loan', lender: 'SBI', totalPrincipal: 100000, remainingAmount: 40000, monthlyEmi: 5000, interestRate: 0, emiDay: 5, status: 'Active' };
const inv: Investment = { id: 'I1', name: 'SBI FD', category: 'Fixed Deposit (FD)', type: 'Lump Sum', monthlySip: 0, totalInvested: 50000, currentValue: 50000, platform: '', startDate: '2026-12-01' };
const sal: SalaryRecord = { id: 'S1', monthYear: '2026-12', company: 'TCS', grossAmount: 52000, deductions: 0, netAmount: 52000, receivedDate: '2026-12-01', status: 'credited' };
const state = { debts: [debt], loans: [loan], investments: [inv], salary: [sal], savingsGoals: [], transactions: [] } as unknown as HisabState;

describe('linkOf', () => {
  it('knows older udhar entries by the ids the record kept', () => {
    expect(linkOf(tx({ id: 'tLend' }), state)).toEqual({ kind: 'debt', id: 'd1' });
    expect(linkOf(tx({ id: 'tPay' }), state)).toEqual({ kind: 'debtPayment', id: 'd1', sub: 'p1' });
    expect(linkOf(tx({ id: 'other' }), state)).toBeNull();
  });
});

describe('entriesOfRecord', () => {
  it('finds linked entries, udhar entries by id, and older salary entries by exact match', () => {
    const txs = [
      tx({ id: 'tLend' }), tx({ id: 'tPay' }), tx({ id: 'e1', link: { kind: 'loanEmi', id: 'L1', principal: 5000 } }),
      tx({ id: 's-old', type: 'income', title: 'Salary - TCS', amount: 52000, date: '2026-12-01' }), tx({ id: 'tea' }),
    ];
    expect(entriesOfRecord('debt', debt, txs).map(t => t.id)).toEqual(['tLend', 'tPay']);
    expect(entriesOfRecord('loan', loan, txs).map(t => t.id)).toEqual(['e1']);
    expect(entriesOfRecord('salary', sal, txs).map(t => t.id)).toEqual(['s-old']);
  });
});

describe('recordUpdateForEntry', () => {
  it('deleting the udhar entry removes the udhar and its repayments', () => {
    const u = recordUpdateForEntry(state, tx({ id: 'tLend', amount: 2000 }), null)!;
    expect(u.patch.debts).toEqual([]);
    expect(u.removeTxIds).toEqual(['tPay']);
    expect(u.deleted).toEqual([{ collection: 'debts', id: 'd1' }]);
  });

  it('changing the udhar amount below what was repaid is refused', () => {
    expect(recordUpdateForEntry(state, tx({ id: 'tLend', amount: 2000 }), 300)!.error).toBeTruthy();
    expect(recordUpdateForEntry(state, tx({ id: 'tLend', amount: 2000 }), 3000)!.patch.debts![0]).toMatchObject({ amount: 3000, settledAmount: 500, status: 'partially_paid' });
  });

  it('deleting or changing a repayment updates the udhar', () => {
    expect(recordUpdateForEntry(state, tx({ id: 'tPay', amount: 500 }), null)!.patch.debts![0]).toMatchObject({ settledAmount: 0, status: 'pending' });
    expect(recordUpdateForEntry(state, tx({ id: 'tPay', amount: 500 }), 2000)!.patch.debts![0]).toMatchObject({ settledAmount: 2000, status: 'settled' });
    expect(recordUpdateForEntry(state, tx({ id: 'tPay', amount: 500 }), 2500)!.error).toBeTruthy();
  });

  it('an EMI entry deleted gives its principal back to the loan; changed, adjusts it', () => {
    const emi = tx({ id: 'e1', type: 'emi', amount: 5000, link: { kind: 'loanEmi', id: 'L1', principal: 4000 } });
    expect(recordUpdateForEntry(state, emi, null)!.patch.loans![0]).toMatchObject({ remainingAmount: 44000, status: 'Active' });
    const changed = recordUpdateForEntry(state, emi, 6000)!;
    expect(changed.patch.loans![0].remainingAmount).toBe(39000);
    expect(changed.link).toEqual({ kind: 'loanEmi', id: 'L1', principal: 5000 });
  });

  it('investment and salary entries keep their records in step', () => {
    const fd = tx({ type: 'investment', amount: 50000, link: { kind: 'investment', id: 'I1' } });
    expect(recordUpdateForEntry(state, fd, null)!.patch.investments![0]).toMatchObject({ totalInvested: 0, currentValue: 0 });
    expect(recordUpdateForEntry(state, fd, 60000)!.patch.investments![0]).toMatchObject({ totalInvested: 60000 });
    const pay = tx({ type: 'income', amount: 52000, link: { kind: 'salary', id: 'S1' } });
    expect(recordUpdateForEntry(state, pay, null)!.patch.salary![0]).toMatchObject({ status: 'pending', receivedDate: '' });
    expect(recordUpdateForEntry(state, pay, 55000)!.patch.salary![0]).toMatchObject({ netAmount: 55000, grossAmount: 55000 });
  });

  it('an entry of no record changes nothing', () => {
    expect(recordUpdateForEntry(state, tx({ id: 'tea' }), null)).toBeNull();
  });
});
