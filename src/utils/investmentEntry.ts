import type { Investment, Transaction } from '../types';

/** Investment kinds the app recognises in an entry, with the holding category and type they create. */
export type InvestmentKind = 'FD' | 'RD' | 'SIP' | 'PPF' | 'NPS' | 'Gold' | 'Stocks' | 'Mutual Fund';

export const FD_CATEGORY = 'Fixed Deposit (FD)';
export const RD_CATEGORY = 'Recurring Deposit (RD)';
export const PPF_CATEGORY = 'PPF / NPS';

const KINDS: { kind: InvestmentKind; re: RegExp; category: string; type: string; monthly: boolean }[] = [
  { kind: 'FD', re: /\bfd\b|\bfds\b|fixed\s*deposit|term\s*deposit/i, category: FD_CATEGORY, type: 'Lump Sum', monthly: false },
  { kind: 'RD', re: /\brd\b|\brds\b|recurring\s*deposit/i, category: RD_CATEGORY, type: 'RD', monthly: true },
  { kind: 'PPF', re: /\bppf\b|public\s*provident/i, category: PPF_CATEGORY, type: 'Lump Sum', monthly: false },
  { kind: 'NPS', re: /\bnps\b|national\s*pension/i, category: PPF_CATEGORY, type: 'Lump Sum', monthly: false },
  { kind: 'SIP', re: /\bsip\b|\bsips\b/i, category: 'Mutual Fund', type: 'SIP', monthly: true },
  { kind: 'Gold', re: /\bgold\b|\bsgb\b|sovereign\s*gold/i, category: 'Gold / Crypto', type: 'Lump Sum', monthly: false },
  { kind: 'Stocks', re: /\bstocks?\b|\bshares?\b|zerodha|upstox|\bequity\b/i, category: 'Equity / Stocks', type: 'Lump Sum', monthly: false },
  { kind: 'Mutual Fund', re: /mutual\s*funds?|\bmf\b|groww/i, category: 'Mutual Fund', type: 'Lump Sum', monthly: false },
];

/** The investment kind named in a piece of text ("50000 FD SBI" → FD), or null. */
export function detectInvestmentKind(text: string) {
  return KINDS.find(k => k.re.test(text || '')) ?? null;
}

const LABEL: Record<InvestmentKind, string> = {
  FD: 'FD', RD: 'RD', SIP: 'SIP', PPF: 'PPF', NPS: 'NPS', Gold: 'Gold', Stocks: 'Stocks', 'Mutual Fund': 'Mutual Fund',
};

const FILLER = /\b(in|into|for|at|on|to|the|a|my|new|started|start|open|opened|opening|invest|invested|investment|deposit|deposited|paid|pay|of|rs|inr|rupees|month|monthly|via|upi|bank|account|ac|a\/c)\b/gi;

/** A short holding name from the entry text: "50000 fd in sbi" → "SBI FD". */
export function holdingName(text: string, kind: InvestmentKind) {
  const k = KINDS.find(x => x.kind === kind)!;
  const rest = (text || '')
    .replace(k.re, ' ')
    .replace(/[₹0-9.,]+/g, ' ')
    .replace(FILLER, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const nice = rest
    .split(' ')
    .filter(Boolean)
    .slice(0, 4)
    .map(w => (w.length <= 4 ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)))
    .join(' ');
  if (!nice) return kind === 'FD' ? 'Fixed Deposit' : kind === 'RD' ? 'Recurring Deposit' : LABEL[kind];
  return `${nice} ${LABEL[kind]}`;
}

const words = (s: string) => new Set((s || '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length >= 2));

/**
 * What an investment entry does to the portfolio: add the amount to an existing holding of the
 * same kind (same name words, or the only active RD / SIP of that kind), or create a new holding.
 * Returns null when the entry is not an investment of a known kind.
 */
export function holdingChangeForEntry(
  tx: Pick<Transaction, 'title' | 'amount' | 'notes' | 'type' | 'date'>,
  investments: readonly Investment[],
): { addToId: string; amount: number } | { create: Omit<Investment, 'id'> } | null {
  if (!(tx.amount > 0)) return null;
  const k = detectInvestmentKind(tx.title) ?? detectInvestmentKind(tx.notes || '');
  if (!k) return null;
  const name = holdingName(tx.title || tx.notes || '', k.kind);
  const nameWords = words(name);
  const sameKind = investments.filter(i => i.category === k.category && (i.status || 'active') === 'active');
  const byName = sameKind.find(i => {
    const iw = words(i.name);
    const shared = [...nameWords].filter(w => iw.has(w) && !['fd', 'rd', 'sip', 'ppf', 'nps', 'fixed', 'recurring', 'deposit'].includes(w));
    return shared.length > 0;
  });
  // Monthly kinds (RD, SIP) without a distinguishing name go to the single holding of that kind.
  const generic = !byName && k.monthly && sameKind.length === 1 && [...nameWords].every(w => ['rd', 'sip', 'recurring', 'deposit'].includes(w));
  const target = byName ?? (generic ? sameKind[0] : undefined);
  // A new lump sum (FD, PPF...) is a new holding even with the same bank name.
  if (target && (k.monthly || k.kind === 'PPF' || k.kind === 'NPS')) return { addToId: target.id, amount: tx.amount };
  return {
    create: {
      name,
      category: k.category,
      type: k.type,
      monthlySip: k.monthly ? tx.amount : 0,
      totalInvested: tx.amount,
      currentValue: tx.amount,
      platform: '',
      startDate: tx.date,
      status: 'active',
      lastPaidMonth: k.monthly ? (tx.date || '').slice(0, 7) : undefined,
    },
  };
}
