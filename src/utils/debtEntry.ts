import type { DebtRecord, Loan, Transaction } from '../types';

/**
 * Reads udhar (money lent or borrowed) and its repayments from a typed or spoken entry, in English,
 * Hindi or Bengali (Roman script): "lent 2000 to Rahul", "gave 500 ramesh", "rahul ko 500 udhar
 * diya", "borrowed 1000 from Amit", "rahul returned 500", "repaid 1000 to amit".
 */
export type DebtAction = { action: 'lent' | 'borrowed' | 'got_back' | 'repaid'; person: string };

const ACTIONS: { action: DebtAction['action']; re: RegExp }[] = [
  { action: 'got_back', re: /\b(returned|got back|received back|gave back|paid back|wapas (?:mila|kiya|diya|de diya)|wapis (?:mila|kiya)|ferot (?:dilo|dilo|dise|pelam|pelum)|phirot (?:dilo|pelam))\b/i },
  { action: 'repaid', re: /\b(repaid|repay|returned to|paid back to|chukaya|chuka diya|lautaya|shodh (?:korlam|dilam)|ferot dilam)\b/i },
  { action: 'lent', re: /\b(lent|lend|gave|given|udhar diya|udhaar diya|udhar de|dhar dilam|dhaar dilam|dhar dilam|ধার দিলাম|उधार दिया)\b/i },
  { action: 'borrowed', re: /\b(borrowed|borrow|took from|taken from|udhar liya|udhaar liya|udhar li|dhar nilam|dhaar nilam|ধার নিলাম|उधार लिया)\b/i },
];

const NOT_NAMES = new Set([
  'to', 'from', 'ko', 'ke', 'ka', 'ki', 'se', 'er', 'theke', 'kache', 'rs', 'inr', 'rupees', 'taka', 'udhar', 'udhaar', 'dhar', 'dhaar', 'diya', 'liya',
  'dilam', 'nilam', 'lent', 'lend', 'gave', 'given', 'borrowed', 'borrow', 'took', 'taken', 'returned', 'repaid', 'repay', 'got', 'back', 'paid', 'received',
  'wapas', 'wapis', 'mila', 'kiya', 'de', 'li', 'ferot', 'phirot', 'pelam', 'dilo', 'cash', 'upi', 'via', 'for', 'as', 'loan', 'money', 'me', 'my', 'i', 'him',
  'her', 'today', 'yesterday', 'chukaya', 'lautaya', 'shodh', 'korlam', 'and', 'aur', 'ar', 'the', 'a', 'an', 'on', 'friend', 'bhai', 'dada', 'didi',
]);

const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();

/** The person in an udhar sentence: after "to"/"from", before "ko"/"ke"/"er theke", else the first name-like word. */
function personIn(text: string): string {
  const t = text.replace(/[₹0-9.,]+/g, ' ').replace(/\s+/g, ' ').trim();
  const after = t.match(/\b(?:to|from)\s+([A-Za-z][A-Za-z]+(?:\s+[A-Z][a-z]+)?)/i);
  if (after && !NOT_NAMES.has(after[1].split(' ')[0].toLowerCase())) return after[1].split(' ').map(cap).join(' ');
  const before = t.match(/\b([A-Za-z][A-Za-z]+)\s+(?:ko|ke|ka|er theke|theke|kache|se)\b/i);
  if (before && !NOT_NAMES.has(before[1].toLowerCase())) return cap(before[1]);
  const word = t.split(' ').find(w => /^[A-Za-z]{2,}$/.test(w) && !NOT_NAMES.has(w.toLowerCase()));
  return word ? cap(word) : '';
}

export function detectDebtAction(text: string): DebtAction | null {
  if (!text) return null;
  // EMIs and bank loans are not udhar.
  if (/\bemi\b|\bloan emi\b|home loan|car loan|personal loan|credit card/i.test(text) && !/udhar|udhaar|dhar\b/i.test(text)) return null;
  const hit = ACTIONS.find(a => a.re.test(text));
  if (!hit) return null;
  const person = personIn(text);
  return person ? { action: hit.action, person } : null;
}

const sameName = (a: string, b: string) => {
  const x = a.trim().toLowerCase();
  const y = b.trim().toLowerCase();
  return !!x && !!y && (x === y || x.split(' ')[0] === y.split(' ')[0]);
};

/** The open udhar with this person that a repayment belongs to (lent → got back, borrowed → repaid). */
export function debtForRepayment(action: DebtAction, debts: readonly DebtRecord[]): DebtRecord | undefined {
  const type = action.action === 'got_back' ? 'lent' : 'borrowed';
  return debts.find(d => d.type === type && d.status !== 'settled' && sameName(d.personName, action.person));
}

const words = (s: string) => new Set((s || '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length >= 3 && !['emi', 'loan', 'paid', 'the'].includes(w)));

/**
 * The loan an EMI entry pays: one whose name or lender shares a word with the entry, else the loan
 * whose EMI equals the amount, else the only active loan.
 */
export function loanForEmi(tx: Pick<Transaction, 'title' | 'notes' | 'amount'>, loans: readonly Loan[]): Loan | undefined {
  const active = loans.filter(l => l.status !== 'Paid Off' && l.remainingAmount > 0);
  const w = words(`${tx.title} ${tx.notes || ''}`);
  const byName = active.find(l => [...words(`${l.name} ${l.lender}`)].some(x => w.has(x)));
  if (byName) return byName;
  const byEmi = active.filter(l => Math.abs((l.monthlyEmi || 0) - tx.amount) < 1);
  if (byEmi.length === 1) return byEmi[0];
  return active.length === 1 ? active[0] : undefined;
}
