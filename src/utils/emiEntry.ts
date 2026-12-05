import type { Loan, Transaction } from '../types';
import { cardBankIn } from './cardEntry';

/**
 * Something bought on EMI, typed or spoken: "phone 30000 on emi", "laptop 60000 no cost emi 6
 * months", "tv 40000 emi te kinlam", "fridge 25000 emi pe liya". Nothing leaves the bank now: it
 * becomes an EMI plan in Loans & EMIs, and each monthly EMI paid comes out of the balance.
 * A monthly payment ("idfc emi 2369 paid", "emi debited 5644") is not a purchase.
 */
const EMI = /\bemi\b/i;
const PURCHASE = new RegExp(
  [
    String.raw`\b(?:on|in|through|via|par|pe|te|me|mein)\s+(?:no[\s-]*cost\s+|easy\s+)?emi\b`,
    String.raw`\bno[\s-]*cost\s+emi\b`,
    String.raw`\bemi\s+(?:te|pe|par|me|mein|e)?\s*(?:kinlam|kinechi|nilam|liya|li|kharida|kharidi|bought|took|purchased)\b`,
    String.raw`\b(?:bought|purchased|kinlam|kinechi|kharida|kharidi)\b.*\bemi\b`,
    String.raw`\bemi\s+(?:purchase|conversion|converted|plan)\b`,
    String.raw`\bconverted\s+(?:to|into)\s+emi\b`,
  ].join('|'),
  'i',
);
const PAYMENT = /\b(?:paid|pay|payment|debited|deducted|auto[\s-]*debit(?:ed)?|bhara|bhar\s*diya|dilam|kata|katlo|kat\s*gaya|gelo)\b/i;
const TENURE = /\b(\d{1,2})\s*(?:months?|mo|mnths?|mahine|mahina|maheene|mas|maas)\b/i;

export type EmiPurchase = { tenureMonths?: number };

export function detectEmiPurchase(text: string): EmiPurchase | null {
  if (!text || !EMI.test(text) || PAYMENT.test(text)) return null;
  const tenure = text.match(TENURE);
  const months = tenure ? Number(tenure[1]) : 0;
  if (!PURCHASE.test(text) && !months) return null;
  return months > 0 && months <= 60 ? { tenureMonths: months } : {};
}

const FILLER = /\b(?:on|in|through|via|par|pe|te|me|mein|no[\s-]*cost|easy|emi|for|months?|mo|mahine|mahina|mas|maas|kinlam|kinechi|nilam|liya|li|kharida|kharidi|bought|took|purchased|purchase|conversion|converted|plan|into|to|credit\s*card|card|rs|inr|rupees?|taka)\b/gi;

/** The thing bought, for the plan's name: "phone emi 12 months" → "Phone". */
export function emiPurchaseName(title: string): string {
  const name = (title || '')
    .replace(/[₹0-9.,]+/g, ' ')
    .replace(FILLER, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!name) return 'EMI purchase';
  return name.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

/** The EMI plan for a purchase entry: no interest unless set later, EMI = amount ÷ months when known. */
export function emiPlanFor(tx: Pick<Transaction, 'title' | 'notes' | 'amount' | 'date'>, purchase: EmiPurchase, id: string): Loan {
  const months = purchase.tenureMonths;
  const day = Number((tx.date || '').slice(8, 10)) || 5;
  return {
    id,
    name: emiPurchaseName(tx.title),
    lender: cardBankIn(`${tx.title} ${tx.notes || ''}`),
    totalPrincipal: tx.amount,
    remainingAmount: tx.amount,
    monthlyEmi: months ? Math.ceil(tx.amount / months) : 0,
    interestRate: 0,
    emiDay: Math.min(28, Math.max(1, day)),
    status: 'Active',
    ...(months ? { tenureMonths: months } : {}),
    startDate: tx.date,
  };
}
