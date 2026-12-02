import { emiFor, emiSplit, loanPlan, monthsToPayOff, simpleInterest } from '../loanMath';
import type { Loan } from '../../types';

describe('loan maths', () => {
  it('EMI: ₹10 lakh at 9% for 20 years = ₹8,997', () => {
    expect(Math.round(emiFor(1000000, 9, 240))).toBe(8997);
  });

  it('EMI: ₹5 lakh car loan at 10% for 5 years = ₹10,624', () => {
    expect(Math.round(emiFor(500000, 10, 60))).toBe(10624);
  });

  it('splits an EMI into interest and principal', () => {
    expect(emiSplit(500000, 10, 10624)).toEqual({ interest: 4167, principal: 6457 });
  });

  it('counts EMIs left and handles an EMI too small for the interest', () => {
    expect(monthsToPayOff(500000, 10, 10624)).toBe(60);
    expect(monthsToPayOff(500000, 10, 4000)).toBe(Infinity);
    expect(monthsToPayOff(12000, 0, 1000)).toBe(12);
  });

  it('plans the rest of a loan', () => {
    const loan: Loan = { id: 'l', name: 'Car', lender: 'HDFC', totalPrincipal: 500000, remainingAmount: 500000, monthlyEmi: 10624, interestRate: 10, emiDay: 5, status: 'Active' };
    const plan = loanPlan(loan, '2026-12-02')!;
    expect(plan.emisLeft).toBe(60);
    expect(plan.payoffDate).toBe('2031-11-05');
    expect(plan.next).toEqual({ interest: 4167, principal: 6457 });
    expect(plan.interestLeft).toBe(10624 * 60 - 500000);
  });

  it('simple interest on udhar', () => {
    expect(simpleInterest(10000, 24, '2026-01-01', '2027-01-01')).toBe(2400);
    expect(simpleInterest(10000, 0, '2026-01-01', '2027-01-01')).toBe(0);
  });
});
