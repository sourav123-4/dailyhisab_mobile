import type { CreditCard, Transaction } from '../types';
import { type CardAsk, resolveCardEntries } from './cardEntry';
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

// ---------- Bill periods ----------

const pad = (n: number) => String(n).padStart(2, '0');
const daysIn = (y: number, m0: number) => new Date(Date.UTC(y, m0 + 1, 0)).getUTCDate();
/** YYYY-MM-DD for a day in month m0 (0-based, may overflow either way), clamped to the month's length. */
function dayOf(y: number, m0: number, day: number) {
  const d = new Date(Date.UTC(y, m0, 1));
  const yy = d.getUTCFullYear();
  const mm = d.getUTCMonth();
  return `${yy}-${pad(mm + 1)}-${pad(Math.min(Math.max(1, day), daysIn(yy, mm)))}`;
}
function nextDay(iso: string) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** Bill and due dates for a new card: IDFC bills on the 19th, other cards on the 15th; both due on the 5th. */
export function defaultBillDays(bank: string) {
  return { statementDay: /idfc/i.test(bank || '') ? 19 : 15, dueDay: 5 };
}

/**
 * First day of the oldest bill that is not due yet: the day after the last bill date whose due date
 * has passed. With bills on the 15th due on the 5th, on 12 Dec that is 16 Nov (the 15 Nov bill was
 * due on 5 Dec; spends from 16 Nov are on the 15 Dec bill, due 5 Jan).
 */
export function unpaidBillStart(card: Pick<CreditCard, 'statementDay' | 'dueDay'>, today: string): string {
  const statementDay = card.statementDay || 15;
  const dueDay = card.dueDay || 5;
  const y = Number(today.slice(0, 4));
  const m0 = Number(today.slice(5, 7)) - 1;
  for (let k = 0; k < 4; k += 1) {
    const bill = dayOf(y, m0 - k, statementDay);
    if (bill > today) continue;
    // Due later the same month when the due day comes after the bill day, otherwise the next month.
    const due = dayOf(y, m0 - k + (dueDay > statementDay ? 0 : 1), dueDay);
    if (due < today) return nextDay(bill);
  }
  return dayOf(y, m0 - 3, 1);
}

export type CardCatchUp = {
  cards: CreditCard[];
  /** Existing entries that changed (linked to a card, or turned into a bill payment). */
  changed: Transaction[];
  /** Entries that name a card but not which one. */
  ask: CardAsk[];
  /** Card id → spends now counted on it that were not before. */
  added: Record<string, number>;
};

/**
 * One-time catch-up for cards whose bill dates are not set yet (`billCycleSet`): gives them the
 * usual bill and due days, links earlier card spends and bill payments from the unpaid bill period
 * that were saved without a card, and counts the card's dues from the start of that period. The
 * amount the card started with is lowered by spends it now counts itself, since what the bank
 * showed as due already included them. Returns null when there is nothing to do.
 */
export function catchUpCardBills(cards: readonly CreditCard[], transactions: readonly Transaction[], today: string, newId: () => string): CardCatchUp | null {
  if (!cards.some(c => !c.billCycleSet)) return null;
  let all: CreditCard[] = cards.map(c => {
    if (c.billCycleSet) return c;
    const untouched = (c.statementDay || 1) === 1 && (c.dueDay || 20) === 20;
    return untouched ? { ...c, ...defaultBillDays(`${c.bank} ${c.name}`) } : c;
  });
  const pending = new Set(all.filter(c => !c.billCycleSet).map(c => c.id));
  const startOf = (c: CreditCard) => unpaidBillStart(c, today);
  const windowStart = all.filter(c => pending.has(c.id)).map(startOf).sort()[0];

  // Earlier entries that were saved without a card.
  const candidates = transactions.filter(tx => (tx.date || '') >= windowStart && !tx.linkedCreditCardId && !tx.cardPaymentFor && !tx.link && tx.type !== 'transfer');
  const res = resolveCardEntries(candidates, all, today, newId, false);
  all = res.cards.map(c => (res.created.some(n => n.id === c.id) ? { ...c, billCycleSet: false } : c));
  for (const c of res.created) pending.add(c.id);
  const byId = new Map(all.map(c => [c.id, c]));
  const original = new Map(candidates.map(tx => [tx.id, tx]));
  const askIds = new Set(res.ask.map(a => a.id));
  const changed: Transaction[] = [];
  for (const tx of res.entries) {
    const before = original.get(tx.id)!;
    const cardId = tx.linkedCreditCardId || tx.cardPaymentFor;
    if (!cardId && !askIds.has(tx.id)) continue;
    const card = cardId ? byId.get(cardId) : undefined;
    // Only cards being caught up, and only spends on a bill that is not due yet.
    if (card && (!pending.has(card.id) || (tx.date || '') < startOf(card))) continue;
    if (tx !== before) changed.push(tx);
  }
  const ask = res.ask.filter(a => changed.some(tx => tx.id === a.id));

  const merged = new Map(transactions.map(tx => [tx.id, tx]));
  for (const tx of changed) merged.set(tx.id, tx);
  const added: Record<string, number> = {};
  all = all.map(card => {
    if (!pending.has(card.id)) return card;
    const from = startOf(card);
    const oldSince = card.duesSince || today;
    const since = from < oldSince ? from : oldSince;
    let charges = 0;
    let payments = 0;
    merged.forEach(tx => {
      const date = tx.date || '';
      if (date < since || date >= oldSince) return;
      if (tx.type === 'transfer') {
        if (tx.cardPaymentFor === card.id) payments += toPaise(tx.amount);
      } else if (tx.linkedCreditCardId === card.id) {
        charges += tx.type === 'income' ? -toPaise(tx.amount) : toPaise(tx.amount);
      }
    });
    // Newly counted: earlier spends now inside the period, plus entries just linked after it.
    const linkedLater = changed
      .filter(tx => tx.linkedCreditCardId === card.id && tx.type !== 'transfer' && (tx.date || '') >= oldSince)
      .reduce((t, tx) => t + (tx.type === 'income' ? -toPaise(tx.amount) : toPaise(tx.amount)), 0);
    if (charges + linkedLater > 0) added[card.id] = fromPaise(charges + linkedLater);
    const opening = Math.max(0, toPaise(card.currentOutstanding || 0) - charges + payments);
    return { ...card, duesSince: since, currentOutstanding: fromPaise(opening), billCycleSet: true };
  });
  return { cards: all, changed, ask, added };
}
