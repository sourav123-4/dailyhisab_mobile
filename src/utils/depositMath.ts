import type { Investment } from '../types';
import { FD_CATEGORY, RD_CATEGORY } from './investmentEntry';

/**
 * Fixed and recurring deposit values with quarterly compounding, the way Indian banks and the post
 * office calculate them. Rates are % a year; time is in months.
 */
const quarterly = (ratePct: number, months: number) => Math.pow(1 + ratePct / 400, Math.max(0, months) / 3);

/** An FD of `principal` after `months`. */
export function fdValue(principal: number, ratePct: number, months: number) {
  return principal * quarterly(ratePct, months);
}

/** An RD of `monthly` per month, `deposits` deposits made, valued `monthsElapsed` after the first. */
export function rdValue(monthly: number, ratePct: number, deposits: number, monthsElapsed: number) {
  let total = 0;
  for (let i = 0; i < deposits; i += 1) total += monthly * quarterly(ratePct, monthsElapsed - i);
  return total;
}

/** Whole and part months between two YYYY-MM-DD dates. */
export function monthsBetween(from: string, to: string) {
  const [y1, m1, d1] = from.split('-').map(Number);
  const [y2, m2, d2] = to.split('-').map(Number);
  if (!y1 || !y2) return 0;
  return Math.max(0, (y2 - y1) * 12 + (m2 - m1) + (d2 - d1) / 30);
}

export function addMonths(date: string, months: number) {
  const [y, m, d] = date.split('-').map(Number);
  const dt = new Date(y, m - 1 + months, d);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export type DepositInfo = {
  /** Value with interest so far (capped at maturity). */
  valueToday: number;
  maturityValue: number;
  maturityDate: string;
  interestToMaturity: number;
  matured: boolean;
};

/** Value today and at maturity of an FD / RD holding with a rate and tenure, or null for other holdings. */
export function depositInfo(inv: Investment, today: string): DepositInfo | null {
  const rate = Number(inv.interestRate) || 0;
  const tenure = Math.round(Number(inv.tenureMonths) || 0);
  if (!(rate > 0) || !(tenure > 0) || !inv.startDate) return null;
  const elapsed = Math.min(tenure, monthsBetween(inv.startDate, today));
  const maturityDate = addMonths(inv.startDate, tenure);
  if (inv.category === FD_CATEGORY) {
    const principal = Number(inv.totalInvested) || 0;
    const maturityValue = fdValue(principal, rate, tenure);
    return {
      valueToday: Math.round(fdValue(principal, rate, elapsed)),
      maturityValue: Math.round(maturityValue),
      maturityDate,
      interestToMaturity: Math.round(maturityValue - principal),
      matured: today >= maturityDate,
    };
  }
  if (inv.category === RD_CATEGORY) {
    const monthly = Number(inv.monthlySip) || 0;
    if (!(monthly > 0)) return null;
    const deposits = Math.min(tenure, Math.max(1, Math.round((Number(inv.totalInvested) || 0) / monthly)));
    const maturityValue = rdValue(monthly, rate, tenure, tenure);
    return {
      valueToday: Math.round(rdValue(monthly, rate, deposits, elapsed)),
      maturityValue: Math.round(maturityValue),
      maturityDate,
      interestToMaturity: Math.round(maturityValue - monthly * tenure),
      matured: today >= maturityDate,
    };
  }
  return null;
}
