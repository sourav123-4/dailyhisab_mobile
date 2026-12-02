import { debtForRepayment, detectDebtAction, loanForEmi } from '../debtEntry';
import type { DebtRecord, Loan } from '../../types';

describe('detectDebtAction', () => {
  it('reads lending in English, Hindi and Bengali', () => {
    expect(detectDebtAction('lent 2000 to Rahul')).toEqual({ action: 'lent', person: 'Rahul' });
    expect(detectDebtAction('gave 500 to ramesh')).toEqual({ action: 'lent', person: 'Ramesh' });
    expect(detectDebtAction('rahul ko 500 udhar diya')).toEqual({ action: 'lent', person: 'Rahul' });
    expect(detectDebtAction('rahul ke 500 dhar dilam')).toEqual({ action: 'lent', person: 'Rahul' });
  });

  it('reads borrowing', () => {
    expect(detectDebtAction('borrowed 1000 from Amit')).toEqual({ action: 'borrowed', person: 'Amit' });
    expect(detectDebtAction('amit se 1000 udhar liya')).toEqual({ action: 'borrowed', person: 'Amit' });
  });

  it('reads repayments both ways', () => {
    expect(detectDebtAction('rahul returned 500')).toEqual({ action: 'got_back', person: 'Rahul' });
    expect(detectDebtAction('repaid 1000 to amit')).toEqual({ action: 'repaid', person: 'Amit' });
  });

  it('leaves ordinary spending and EMIs alone', () => {
    expect(detectDebtAction('500 groceries')).toBeNull();
    expect(detectDebtAction('paid 5000 car loan emi')).toBeNull();
  });
});

describe('matching', () => {
  const debt = (over: Partial<DebtRecord>): DebtRecord => ({ id: 'd', personName: 'Rahul Das', type: 'lent', amount: 2000, settledAmount: 0, date: '2026-11-01', status: 'pending', ...over });
  it('finds the open udhar with the same person', () => {
    expect(debtForRepayment({ action: 'got_back', person: 'Rahul' }, [debt({})])?.id).toBe('d');
    expect(debtForRepayment({ action: 'repaid', person: 'Rahul' }, [debt({})])).toBeUndefined();
    expect(debtForRepayment({ action: 'got_back', person: 'Rahul' }, [debt({ status: 'settled' })])).toBeUndefined();
  });

  const loan = (over: Partial<Loan>): Loan => ({ id: 'l1', name: 'Car loan', lender: 'HDFC', totalPrincipal: 500000, remainingAmount: 400000, monthlyEmi: 10624, interestRate: 10, emiDay: 5, status: 'Active', ...over });
  it('finds the loan an EMI pays', () => {
    const loans = [loan({}), loan({ id: 'l2', name: 'Home loan', lender: 'SBI', monthlyEmi: 25000 })];
    expect(loanForEmi({ title: 'hdfc emi', amount: 10624 }, loans)?.id).toBe('l1');
    expect(loanForEmi({ title: 'emi', amount: 25000 }, loans)?.id).toBe('l2');
    expect(loanForEmi({ title: 'emi', amount: 999 }, loans)).toBeUndefined();
    expect(loanForEmi({ title: 'emi', amount: 999 }, [loan({})])?.id).toBe('l1');
  });
});
