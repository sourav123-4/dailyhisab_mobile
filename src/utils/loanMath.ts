import type { Loan } from '../types';
import { addMonths } from './depositMath';

/**
 * Loan maths on reducing balance, the way Indian banks calculate EMIs: interest each month is
 * (balance × yearly rate / 12), and the rest of the EMI pays down the principal.
 */
const monthlyRate = (ratePct: number) => ratePct / 1200;

/** EMI for a loan of `principal` at `ratePct` a year over `months`. */
export function emiFor(principal: number, ratePct: number, months: number) {
  if (!(principal > 0) || !(months > 0)) return 0;
  const r = monthlyRate(ratePct);
  if (r === 0) return principal / months;
  const f = Math.pow(1 + r, months);
  return (principal * r * f) / (f - 1);
}

/** How one EMI payment splits into interest and principal on the current balance. */
export function emiSplit(balance: number, ratePct: number, emi: number) {
  const interest = Math.min(emi, balance * monthlyRate(ratePct));
  const principal = Math.min(balance, Math.max(0, emi - interest));
  return { interest: Math.round(interest), principal: Math.round(principal) };
}

/** EMIs left to clear `balance` with `emi` a month (Infinity when the EMI does not cover the interest). */
export function monthsToPayOff(balance: number, ratePct: number, emi: number) {
  if (!(balance > 0)) return 0;
  if (!(emi > 0)) return Infinity;
  const r = monthlyRate(ratePct);
  if (r === 0) return Math.ceil(balance / emi);
  if (emi <= balance * r) return Infinity;
  return Math.ceil(-Math.log(1 - (r * balance) / emi) / Math.log(1 + r));
}

export type LoanPlan = {
  emisLeft: number;
  /** Month (YYYY-MM-DD) of the last EMI. */
  payoffDate: string;
  interestLeft: number;
  /** Interest and principal in the next EMI. */
  next: { interest: number; principal: number };
};

/** EMIs left, payoff date and interest still to pay, from the loan's balance, rate and EMI. */
export function loanPlan(loan: Loan, today: string): LoanPlan | null {
  const balance = Number(loan.remainingAmount) || 0;
  const rate = Number(loan.interestRate) || 0;
  const emi = Number(loan.monthlyEmi) || 0;
  if (!(balance > 0) || !(emi > 0)) return null;
  const n = monthsToPayOff(balance, rate, emi);
  if (!Number.isFinite(n)) return null;
  const day = String(Math.min(28, Math.max(1, loan.emiDay || 5))).padStart(2, '0');
  const thisMonthEmi = `${today.slice(0, 7)}-${day}`;
  const firstEmi = thisMonthEmi >= today ? thisMonthEmi : addMonths(thisMonthEmi, 1);
  return {
    emisLeft: n,
    payoffDate: addMonths(firstEmi, n - 1),
    interestLeft: Math.max(0, Math.round(emi * n - balance)),
    next: emiSplit(balance, rate, emi),
  };
}

/** Simple interest on money lent or borrowed: amount × yearly rate × time. */
export function simpleInterest(amount: number, ratePct: number, fromDate: string, toDate: string) {
  if (!(amount > 0) || !(ratePct > 0) || !fromDate || toDate <= fromDate) return 0;
  const days = (new Date(toDate).getTime() - new Date(fromDate).getTime()) / 86400000;
  return Math.round((amount * ratePct * days) / (100 * 365));
}
