import { cardBankIn } from './cardEntry';
import { detectDebtAction, type DebtAction } from './debtEntry';
import { detectInvestmentKind, holdingName, type InvestmentKind } from './investmentEntry';
import { emiFor } from './loanMath';

/**
 * One-line entries on the Udhar, Loans, Investments and Salary pages, read on the phone first:
 * "lent 2000 to rahul 2%", "home loan 5 lakh sbi 8.5% 5 years", "fd 50000 sbi 7% 1 year",
 * "salary 52000 tcs". When a line cannot be read here, the app asks the AI, which returns the same
 * shapes (checked by the normalize functions below).
 */

export type QuickLineKind = 'debt' | 'loan' | 'investment' | 'salary';

export type DebtLine = { action: DebtAction['action']; person: string; amount: number; interestRate?: number };
export type LoanLine =
  | { action: 'new'; name: string; lender: string; amount: number; monthlyEmi: number; interestRate: number; tenureMonths?: number; credit: boolean }
  | { action: 'emi_paid'; name: string; lender: string; amount: number };
export type InvestmentLine = {
  kind: InvestmentKind;
  name: string;
  amount: number;
  interestRate?: number;
  tenureMonths?: number;
  /** Already bought earlier: added to the portfolio without taking the money from the balance now. */
  alreadyOwned: boolean;
  /** Savings box: what it is being saved up for. */
  targetAmount?: number;
};
export type SalaryLine = { company: string; net: number; gross?: number; month?: string; status: 'credited' | 'pending' };

type Num = { value: number; role: 'rate' | 'months' | 'monthly' | 'plain' };

const MULT: Record<string, number> = { k: 1e3, thousand: 1e3, hazar: 1e3, hajar: 1e3, l: 1e5, lakh: 1e5, lakhs: 1e5, lac: 1e5, lacs: 1e5, cr: 1e7, crore: 1e7 };

/** Every number in a line, with what it is: a rate (8.5%), a tenure (5 years → 60), a monthly amount (emi 12000), or a plain amount (5 lakh). */
export function numbersIn(text: string): Num[] {
  const out: Num[] = [];
  const re = /(₹|rs\.?\s*|inr\s*)?(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|hazar|hajar|lakhs?|lacs?|l|cr|crore)?\b\s*(%|percent|pc\b)?\s*(?:(years?|yrs?|y|saal|sal|bochor|bachar|months?|mo|mnths?|mahine|mahina|mas|maas)\b)?/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const raw = Number(m[2].replace(/,/g, ''));
    if (!Number.isFinite(raw)) continue;
    const unit = (m[3] || '').toLowerCase();
    const value = raw * (MULT[unit] || 1);
    const before = text.slice(Math.max(0, m.index - 12), m.index).toLowerCase();
    const after = text.slice(m.index + m[0].length, m.index + m[0].length + 14).toLowerCase();
    if (m[4]) out.push({ value: raw, role: 'rate' });
    else if (m[5]) out.push({ value: /^(y|yr|year|saal|sal|bochor|bachar)/i.test(m[5]) ? raw * 12 : raw, role: 'months' });
    else if (/\bemi\s*(of\s*)?$|\bmonthly\s*$|\binstal+ment\s*$/.test(before) || /^\s*(\/\s*m|per\s*month|a\s*month|monthly|emi\b|every\s*month)/.test(after)) out.push({ value, role: 'monthly' });
    else out.push({ value, role: 'plain' });
  }
  return out;
}

const first = (nums: Num[], role: Num['role']) => nums.find(n => n.role === role)?.value;
const biggest = (nums: Num[]) => nums.filter(n => n.role === 'plain').reduce<number | undefined>((b, n) => (b === undefined || n.value > b ? n.value : b), undefined);
const personName = (s: string) => s.split(/\s+/).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(' ');
const title = (s: string) => s.split(' ').filter(Boolean).map(w => (w.length <= 3 ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1).toLowerCase())).join(' ');

export function parseDebtLine(text: string): DebtLine | null {
  const act = detectDebtAction(text);
  const nums = numbersIn(text);
  const amount = first(nums, 'plain');
  if (!act || !amount) return null;
  const rate = first(nums, 'rate');
  return { action: act.action, person: act.person, amount, ...(rate ? { interestRate: rate } : {}) };
}

const LENDERS: { name: string; re: RegExp }[] = [
  { name: 'Bajaj Finance', re: /\bbajaj\b/i },
  { name: 'Slice', re: /\bslice\b/i },
  { name: 'CRED', re: /\bcred\b/i },
  { name: 'KreditBee', re: /\bkredit\s*bee\b/i },
  { name: 'MoneyView', re: /\bmoney\s*view\b/i },
  { name: 'Navi', re: /\bnavi\b/i },
  { name: 'LIC', re: /\blic\b/i },
  { name: 'Tata Capital', re: /\btata\s*capital\b/i },
  { name: 'Muthoot', re: /\bmuthoot\b/i },
  { name: 'HDB', re: /\bhdb\b/i },
  { name: 'PNB', re: /\bpnb\b/i },
  { name: 'Canara', re: /\bcanara\b/i },
  { name: 'Union Bank', re: /\bunion\s*bank\b/i },
];

export const lenderIn = (text: string) => cardBankIn(text) || LENDERS.find(l => l.re.test(text))?.name || '';

const LOAN_KIND = /\b(home|house|car|bike|two[\s-]*wheeler|personal|education|student|gold|business|phone|mobile|laptop|consumer)\s+loan\b/i;
const LOAN_FILLER = /\b(took|taken|take|got|new|a|an|my|the|from|of|at|for|with|on|loan|rate|interest|tenure|emi|per|month|months|monthly|years?|yrs?|credited|received|in|into|account|bank|to|and|rs|inr|rupees|lakhs?|lacs?|thousand|crore|cr|k|l|liya|nilam|pelam|mila)\b/gi;

export function parseLoanLine(text: string): LoanLine | null {
  if (!/\b(loan|emi)\b/i.test(text)) return null;
  const nums = numbersIn(text);
  const lender = lenderIn(text);
  const kind = text.match(LOAN_KIND);
  const rest = title(text.replace(/[₹%0-9.,/]+/g, ' ').replace(LOAN_FILLER, ' ').replace(new RegExp(lender.split(' ')[0] || '^$', 'i'), ' ').replace(/\s+/g, ' ').trim());
  const name = kind ? `${title(kind[1])} Loan` : rest ? `${rest} Loan` : lender ? `${lender} Loan` : 'Loan';
  if (/\b(paid|pay|debited|deducted|bhara|dilam|kata)\b/i.test(text)) {
    const amount = first(nums, 'monthly') ?? first(nums, 'plain');
    return amount ? { action: 'emi_paid', name, lender, amount } : null;
  }
  const amount = biggest(nums);
  if (!amount) return null;
  const rate = first(nums, 'rate') || 0;
  const months = first(nums, 'months');
  let emi = first(nums, 'monthly') || 0;
  if (!emi && months) emi = rate > 0 ? emiFor(amount, rate, months) : Math.ceil(amount / months);
  return {
    action: 'new',
    name,
    lender,
    amount,
    monthlyEmi: emi,
    interestRate: rate,
    ...(months ? { tenureMonths: months } : {}),
    credit: /\b(credited|received|in\s+(?:my\s+)?(?:bank|account)|to\s+(?:my\s+)?(?:bank|account)|got|pelam|mila|aaya|elo)\b/i.test(text),
  };
}

export function parseInvestmentLine(text: string): InvestmentLine | null {
  const k = detectInvestmentKind(text);
  if (!k) return null;
  // "target 50000" / "goal 1 lakh": what a savings box is for, not the amount put in.
  const targetM = text.match(/\b(?:target|goal|lakshya)\s*(?:of\s*)?(?:₹|rs\.?\s*)?(\d[\d,]*(?:\.\d+)?)\s*(k|lakhs?|lacs?|l)?\b/i);
  const targetAmount = targetM ? Number(targetM[1].replace(/,/g, '')) * (MULT[(targetM[2] || '').toLowerCase()] || 1) : 0;
  const nums = numbersIn(targetM ? text.replace(targetM[0], ' ') : text);
  const amount = first(nums, 'plain') ?? first(nums, 'monthly');
  if (!amount) return null;
  const rate = first(nums, 'rate');
  const months = first(nums, 'months');
  const platform = cardBankIn(text) || (text.match(/\b(groww|zerodha|upstox|kuvera|paytm\s*money|coin|post\s*office)\b/i)?.[1] ?? '');
  const base = holdingName((targetM ? text.replace(targetM[0], ' ') : text).replace(/\b\d+(?:\.\d+)?\s*(%|years?|yrs?|months?|mahine|saal|bochor)/gi, ' ').replace(/\b(old|existing|already|have|purano|purana|pehle|ache)\b/gi, ' '), k.kind);
  return {
    kind: k.kind,
    name: base || (platform ? `${title(platform)} ${k.kind}` : k.kind),
    amount,
    ...(rate ? { interestRate: rate } : {}),
    ...(months ? { tenureMonths: months } : {}),
    alreadyOwned: /\b(old|existing|already|purano|purana|pehle\s*se|ache)\b/i.test(text),
    ...(targetAmount ? { targetAmount } : {}),
  };
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** "salary 52000 tcs", "tcs salary 60000 gross 52298 net november", "salary 45000 pending". */
export function parseSalaryLine(text: string, today: string): SalaryLine | null {
  if (!/\b(salary|stipend|tankha|tankhwah|beton|betan|maine|pay\s*check|paycheck)\b/i.test(text)) return null;
  const grossM = text.match(/(\d[\d,]*(?:\.\d+)?)\s*(k|lakhs?|l)?\s*gross|gross\s*(?:of\s*)?(\d[\d,]*(?:\.\d+)?)\s*(k|lakhs?|l)?/i);
  const netM = text.match(/(\d[\d,]*(?:\.\d+)?)\s*(k|lakhs?|l)?\s*(?:net|in\s*hand|take\s*home)|(?:net|in\s*hand|take\s*home)\s*(\d[\d,]*(?:\.\d+)?)\s*(k|lakhs?|l)?/i);
  const val = (m: RegExpMatchArray | null) => {
    if (!m) return undefined;
    const raw = Number((m[1] || m[3] || '').replace(/,/g, ''));
    const unit = (m[2] || m[4] || '').toLowerCase();
    return raw * (MULT[unit] || 1) || undefined;
  };
  const gross = val(grossM);
  const plain = numbersIn(text).filter(n => n.role === 'plain').map(n => n.value).filter(v => v >= 100);
  const net = val(netM) ?? plain.find(v => v !== gross) ?? gross;
  if (!net) return null;
  const monIdx = MONTHS.findIndex(mo => new RegExp(`\\b${mo}[a-z]*\\b`, 'i').test(text));
  let month: string | undefined;
  if (monIdx >= 0) {
    const y = Number(today.slice(0, 4));
    const cur = Number(today.slice(5, 7)) - 1;
    month = `${monIdx > cur ? y - 1 : y}-${String(monIdx + 1).padStart(2, '0')}`;
  } else if (/\blast\s*month\b|\bpichle\s*mahine\b|\bgoto\s*mash\b/i.test(text)) {
    const d = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 2, 1);
    month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }
  const company = title(
    text
      .replace(/[₹0-9.,]+\s*(k|lakhs?|l)?\b/gi, ' ')
      .replace(/\b(salary|stipend|tankha|tankhwah|beton|betan|maine|paycheck|pay\s*check|gross|net|in\s*hand|take\s*home|credited|received|got|pending|not|yet|from|of|for|month|this|last|the|my|rs|inr|rupees|mila|aaya|pelam|elo|ayeche|aayega|asbe|pichle|mahine|goto|mash)\b/gi, ' ')
      .replace(new RegExp(`\\b(${MONTHS.join('|')})[a-z]*\\b`, 'gi'), ' ')
      .replace(/\s+/g, ' ')
      .trim(),
  );
  const pending = /\b(pending|not\s*(?:yet\s*)?(?:credited|received|come)|aayega|ayega|asbe|abhi\s*nahi)\b/i.test(text);
  return { company: company || 'Salary', net, ...(gross && gross !== net ? { gross } : {}), ...(month ? { month } : {}), status: pending ? 'pending' : 'credited' };
}

// ---------- AI results, checked into the same shapes ----------

const num = (v: unknown) => {
  const n = typeof v === 'string' ? Number(v.replace(/[^0-9.]/g, '')) : Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
};
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

export function normalizeDebtLine(j: any): DebtLine | null {
  const action = ['lent', 'borrowed', 'got_back', 'repaid'].includes(j?.action) ? j.action : null;
  const person = personName(str(j?.person));
  const amount = num(j?.amount);
  if (!action || !person || !amount) return null;
  const rate = num(j?.interestRate);
  return { action, person, amount, ...(rate ? { interestRate: rate } : {}) };
}

export function normalizeLoanLine(j: any): LoanLine | null {
  const amount = num(j?.amount);
  if (!amount) return null;
  const name = str(j?.name) || 'Loan';
  const lender = str(j?.lender);
  if (j?.action === 'emi_paid') return { action: 'emi_paid', name, lender, amount };
  const rate = num(j?.interestRate);
  const months = Math.round(num(j?.tenureMonths)) || undefined;
  let emi = num(j?.monthlyEmi);
  if (!emi && months) emi = rate > 0 ? emiFor(amount, rate, months) : Math.ceil(amount / months);
  return { action: 'new', name, lender, amount, monthlyEmi: emi, interestRate: rate, ...(months ? { tenureMonths: months } : {}), credit: !!j?.creditedToAccount };
}

const KIND_NAMES: InvestmentKind[] = ['FD', 'RD', 'SIP', 'PPF', 'NPS', 'Gold', 'Stocks', 'Mutual Fund', 'Savings box'];

export function normalizeInvestmentLine(j: any): InvestmentLine | null {
  const kind = KIND_NAMES.find(k => k.toLowerCase() === str(j?.kind).toLowerCase());
  const amount = num(j?.amount);
  if (!kind || !amount) return null;
  let name = str(j?.name) || kind;
  // The name must say the kind, so the holding is filed under it.
  if (detectInvestmentKind(name)?.kind !== kind) name = `${name} ${kind}`.trim();
  const rate = num(j?.interestRate);
  const months = Math.round(num(j?.tenureMonths)) || undefined;
  const target = num(j?.targetAmount);
  return { kind, name, amount, ...(rate ? { interestRate: rate } : {}), ...(months ? { tenureMonths: months } : {}), alreadyOwned: !!j?.alreadyOwned, ...(target ? { targetAmount: target } : {}) };
}

export function normalizeSalaryLine(j: any): SalaryLine | null {
  const net = num(j?.netAmount);
  if (!net) return null;
  const gross = num(j?.grossAmount);
  const month = /^\d{4}-\d{2}$/.test(str(j?.month)) ? str(j?.month) : undefined;
  return { company: str(j?.company) || 'Salary', net, ...(gross && gross !== net ? { gross } : {}), ...(month ? { month } : {}), status: j?.status === 'pending' ? 'pending' : 'credited' };
}

/** The instruction for the AI, per page. */
export function quickLinePrompt(kind: QuickLineKind, text: string, today: string): string {
  const shapes: Record<QuickLineKind, string> = {
    debt: '{"action": "lent" | "borrowed" | "got_back" | "repaid", "person": string, "amount": number, "interestRate": number (% a year, 0 if none)}. "lent" = I gave money to someone; "borrowed" = I took money from someone; "got_back" = someone returned money to me; "repaid" = I returned money I had borrowed.',
    loan: '{"action": "new" | "emi_paid", "name": string (e.g. "Home Loan", "Bike Loan"), "lender": string (bank or app, "" if none), "amount": number (the loan amount for "new", the EMI paid for "emi_paid"), "monthlyEmi": number (0 if not said), "interestRate": number (% a year, 0 if none), "tenureMonths": number (years × 12, 0 if not said), "creditedToAccount": boolean (true if the loan money came into my bank account)}.',
    investment: '{"kind": "FD" | "RD" | "SIP" | "PPF" | "NPS" | "Gold" | "Stocks" | "Mutual Fund" | "Savings box", "name": string (short, e.g. "SBI FD", "Axis Bluechip SIP", "Home box"), "amount": number (amount invested now; for RD or SIP the monthly amount), "interestRate": number (% a year, 0 if none), "tenureMonths": number (years × 12, 0 if not said), "alreadyOwned": boolean (true if bought earlier and no money is paid now), "targetAmount": number (savings goal, 0 if none)}. "Savings box" is cash kept aside at home (box, gullak, piggy bank), with no interest.',
    salary: `{"company": string ("" if not said), "netAmount": number (amount received in hand), "grossAmount": number (0 if not said), "month": string ("YYYY-MM", "" if not said; today is ${today}), "status": "credited" | "pending"}.`,
  };
  return `You read one line typed in an Indian money app (English, Hindi or Bengali, Roman or native script; amounts may use k, lakh, crore).
Line: "${text.replace(/"/g, "'")}"
Return ONLY a JSON object: ${shapes[kind]}
If the line does not contain this, return {}.`;
}
