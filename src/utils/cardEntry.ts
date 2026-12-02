import type { CreditCard } from '../types';

/**
 * Credit card spends and bill payments in a typed or spoken entry: "500 swiggy hdfc card",
 * "1200 amazon on icici credit card" (spend), "paid 12000 hdfc card bill", "credit card payment
 * 5000 sbi" (payment). The card is the one whose name or bank appears in the text, or the only card.
 */
export type CardEntry = { kind: 'spend' | 'payment'; cardId: string | null };

const PAYMENT = /\b(card\s*bill|credit\s*card\s*(?:bill|payment|dues?|due)|cc\s*(?:bill|payment)|card\s*payment|card\s*(?:dues?|due)\s*(?:paid|clear(?:ed)?)|paid\s+(?:the\s+)?(?:\w+\s+){0,2}(?:credit\s*)?card(?:\s*bill)?|clear(?:ed)?\s+(?:\w+\s+)?card)\b/i;
const SPEND = /\b(credit\s*card|\bcc\b|card)\b/i;
const NOT_CREDIT = /\bdebit\s*card\b|\batm\s*card\b/i;

const IGNORE = new Set(['card', 'credit', 'bank', 'the', 'and', 'pay', 'gold', 'platinum', 'select', 'rewards', 'signature']);
const words = (s: string) => (s || '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length >= 3 && !IGNORE.has(w));

export function detectCardEntry(text: string, cards: readonly CreditCard[]): CardEntry | null {
  if (!text || NOT_CREDIT.test(text) || !SPEND.test(text)) return null;
  const kind: CardEntry['kind'] = PAYMENT.test(text) ? 'payment' : 'spend';
  if (!cards.length) return null;
  const said = new Set(words(text));
  const named = cards.filter(c => words(`${c.name} ${c.bank}`).some(w => said.has(w)));
  const cardId = named.length === 1 ? named[0].id : cards.length === 1 ? cards[0].id : null;
  return { kind, cardId };
}
