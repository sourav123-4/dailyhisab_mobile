import type { CreditCard, Transaction } from '../types';
import { fromPaise, toPaise } from './money';

/**
 * A card's dues as a running balance: the amount due when tracking started, plus every spend
 * charged to it since, minus card refunds and bill payments since. Never below zero: a payment
 * larger than the tracked dues cleared older dues the app did not know about.
 */
export function cardDues(card: CreditCard, transactions: readonly Transaction[]) {
  const since = card.duesSince || '';
  const moves: { date: string; paise: number }[] = [];
  for (const tx of transactions) {
    const date = tx.date || '';
    if (date < since) continue;
    if (tx.type === 'transfer') {
      if (tx.cardPaymentFor === card.id) moves.push({ date, paise: -toPaise(tx.amount) });
    } else if (tx.linkedCreditCardId === card.id) {
      moves.push({ date, paise: tx.type === 'income' ? -toPaise(tx.amount) : toPaise(tx.amount) });
    }
  }
  // In date order; on the same day, charges before payments.
  moves.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : b.paise - a.paise));
  let paise = toPaise(card.currentOutstanding || 0);
  for (const m of moves) paise = Math.max(0, paise + m.paise);
  return fromPaise(paise);
}

/** Minimum due as banks usually set it: 5% of the dues, at least ₹200 (or the whole due if smaller). */
export function minimumDue(dues: number) {
  if (!(dues > 0)) return 0;
  return Math.min(dues, Math.max(200, Math.ceil((dues * 0.05) / 10) * 10));
}

/** Start the running balance for cards that have none yet, carrying over what was shown as due. */
export function startCardTracking(cards: readonly CreditCard[], transactions: readonly Transaction[], today: string): CreditCard[] | null {
  const month = today.slice(0, 7);
  let changed = false;
  const next = cards.map(card => {
    if (card.duesSince) return card;
    changed = true;
    // Before: dues shown = opening outstanding + this month's card spends.
    const thisMonth = transactions
      .filter(tx => tx.linkedCreditCardId === card.id && (tx.date || '').startsWith(month) && (tx.date || '') < today && tx.type !== 'income' && tx.type !== 'transfer')
      .reduce((sum, tx) => sum + toPaise(tx.amount), 0);
    return { ...card, currentOutstanding: fromPaise(toPaise(card.currentOutstanding || 0) + thisMonth), duesSince: today };
  });
  return changed ? next : null;
}
