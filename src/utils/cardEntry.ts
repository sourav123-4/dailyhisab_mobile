import type { CreditCard, Transaction } from '../types';
import { defaultBillDays, unpaidBillStart } from './cardDues';

/**
 * Credit card spends and bill payments in a typed or spoken entry: "500 swiggy hdfc card",
 * "1200 amazon on icici credit card" (spend), "paid 12000 hdfc card bill", "credit card payment
 * 5000 sbi" (payment). The card is the one whose name or bank appears in the text, or the only card.
 */
export type CardEntry = { kind: 'spend' | 'payment'; cardId: string | null; bank: string };

const PAYMENT = /\b(card\s*bill|credit\s*card\s*(?:bill|payment|dues?|due)|cc\s*(?:bill|payment)|card\s*payment|card\s*(?:dues?|due)\s*(?:paid|clear(?:ed)?)|paid\s+(?:the\s+)?(?:\w+\s+){0,2}(?:credit\s*)?card(?:\s*bill)?|clear(?:ed)?\s+(?:\w+\s+)?card)\b/i;
const CREDIT_CARD = /\b(credit\s*card|cc)\b/i;
const CARD = /\bcard\b/i;
const NOT_CREDIT = /\bdebit\s*card\b|\batm\s*card\b/i;

/** Card issuers as people write them (including common misspellings), with the name to show. */
const BANKS: { bank: string; re: RegExp }[] = [
  { bank: 'IDFC', re: /\bidfc\b/i },
  { bank: 'Axis', re: /\baxis\b/i },
  { bank: 'IndusInd', re: /\bindus(?:ind|land|lnd|ins)?\b/i },
  { bank: 'SBI', re: /\bsbi\b/i },
  { bank: 'HDFC', re: /\bhdfc\b/i },
  { bank: 'ICICI', re: /\bicici\b/i },
  { bank: 'Kotak', re: /\bkotak\b/i },
  { bank: 'RBL', re: /\brbl\b/i },
  { bank: 'Yes Bank', re: /\byes\s*bank\b/i },
  { bank: 'AU', re: /\bau\s*(?:bank|small\s*finance)\b/i },
  { bank: 'Amex', re: /\b(?:amex|american\s*express)\b/i },
  { bank: 'OneCard', re: /\bone\s*card\b/i },
  { bank: 'Bank of Baroda', re: /\b(?:bob|bank\s*of\s*baroda)\b/i },
  { bank: 'Federal', re: /\bfederal\b/i },
  { bank: 'HSBC', re: /\bhsbc\b/i },
  { bank: 'Standard Chartered', re: /\b(?:standard\s*chartered|stanchart)\b/i },
  { bank: 'Citi', re: /\bciti(?:bank)?\b/i },
  { bank: 'Scapia', re: /\bscapia\b/i },
  { bank: 'Tata Neu', re: /\btata\s*neu\b/i },
];

/** The card issuer named in a text ("grocery in indusland credit card" → "IndusInd"), or ''. */
export function cardBankIn(text: string): string {
  return BANKS.find(b => b.re.test(text || ''))?.bank || '';
}

const IGNORE = new Set(['card', 'credit', 'bank', 'the', 'and', 'pay', 'gold', 'platinum', 'select', 'rewards', 'signature']);
const words = (s: string) => (s || '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length >= 3 && !IGNORE.has(w));

/**
 * A card spend or bill payment in `text`. `paidByCard` is true when the entry's payment method is
 * already Credit Card. A bare "card" counts only with a bank or card name ("birthday card" does not).
 */
export function detectCardEntry(text: string, cards: readonly CreditCard[], paidByCard = false): CardEntry | null {
  if (!text || NOT_CREDIT.test(text)) return null;
  const bank = cardBankIn(text);
  const said = new Set(words(text));
  const named = cards.filter(c => words(`${c.name} ${c.bank}`).some(w => said.has(w)) || (!!bank && cardBankIn(`${c.bank} ${c.name}`) === bank));
  if (!paidByCard && !CREDIT_CARD.test(text) && !(CARD.test(text) && (bank || named.length))) return null;
  const kind: CardEntry['kind'] = PAYMENT.test(text) ? 'payment' : 'spend';
  const cardId = named.length === 1 ? named[0].id : !bank && cards.length === 1 ? cards[0].id : null;
  return { kind, cardId, bank };
}

export type CardAsk = { id: string; kind: 'spend' | 'payment'; title: string };

/**
 * Turns card spends and bill payments among new entries into card-linked spends (they add to the
 * card's dues and do not leave the bank) and transfers (the bill payment that does). A card named
 * by its bank that is not saved yet is added; with several cards and none named, the entry is
 * returned in `ask`. `useNotes`: also read each entry's notes (only safe for a single entry, as a
 * voice entry's notes hold the whole sentence).
 */
export function resolveCardEntries(
  entries: readonly Transaction[],
  cards: readonly CreditCard[],
  today: string,
  newId: () => string,
  useNotes = entries.length === 1,
): { entries: Transaction[]; cards: CreditCard[]; created: CreditCard[]; ask: CardAsk[] } {
  let all = [...cards];
  const created: CreditCard[] = [];
  const ask: CardAsk[] = [];
  const out = entries.map(tx => {
    if (tx.type === 'transfer') return tx;
    const paidByCard = tx.paymentMethod === 'Credit Card';
    const text = useNotes ? `${tx.title} ${tx.notes || ''}` : tx.title;
    const hit = detectCardEntry(text, all, paidByCard);
    if (!hit) return tx;
    let card = (tx.linkedCreditCardId && all.find(c => c.id === tx.linkedCreditCardId)) || (hit.cardId ? all.find(c => c.id === hit.cardId) : undefined);
    if (!card && (hit.bank || all.length === 0)) {
      const days = defaultBillDays(hit.bank);
      // Spends from the start of the bill that is not due yet count, including back-dated ones.
      const start = unpaidBillStart(days, today);
      const date = tx.date && tx.date < start ? tx.date : start;
      card = {
        id: newId(),
        name: hit.bank ? `${hit.bank} Credit Card` : 'Credit Card',
        bank: hit.bank,
        limit: 0,
        ...days,
        currentOutstanding: 0,
        duesSince: date,
        billCycleSet: true,
      };
      all = [card, ...all];
      created.push(card);
    }
    if (hit.kind === 'payment') {
      if (!card) ask.push({ id: tx.id, kind: 'payment', title: tx.title });
      const { linkedCreditCardId: _drop, ...rest } = tx;
      return {
        ...rest,
        type: 'transfer' as const,
        category: 'Card Payment',
        paymentMethod: paidByCard ? 'NetBanking' : tx.paymentMethod || 'NetBanking',
        title: card ? `Card payment - ${card.name}` : 'Card payment',
        ...(card ? { cardPaymentFor: card.id } : {}),
      };
    }
    if (!card) ask.push({ id: tx.id, kind: 'spend', title: tx.title });
    return { ...tx, paymentMethod: 'Credit Card', ...(card ? { linkedCreditCardId: card.id } : {}) };
  });
  return { entries: out, cards: all, created, ask };
}
