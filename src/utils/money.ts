import { groupIN } from './fastFormat';
/**
 * Money helpers. Amounts are stored as rupees (numbers) for compatibility with existing local and
 * cloud records, but every sum and split is done in integer paise so totals never drift
 * (0.1 + 0.2 !== 0.3 in floating point).
 */

/** Rupees → integer paise. Non-numbers become 0. */
export const toPaise = (rupees: unknown): number => {
  const n = typeof rupees === 'number' ? rupees : Number(rupees);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
};

/** Integer paise → rupees. */
export const fromPaise = (paise: number): number => paise / 100;

/** Rounds a rupee value to the nearest paisa. */
export const roundRupees = (rupees: unknown): number => fromPaise(toPaise(rupees));

/** Exact sum of rupee values (computed in paise). */
export function sumRupees(values: Iterable<unknown>): number {
  let paise = 0;
  for (const v of values) paise += toPaise(v);
  return fromPaise(paise);
}

/** Exact sum of a field over records. */
export function sumBy<T>(items: readonly T[], pick: (item: T) => unknown): number {
  let paise = 0;
  for (const item of items) paise += toPaise(pick(item));
  return fromPaise(paise);
}

/**
 * Splits an amount into `parts` shares that add up exactly to the total. The first shares get
 * the extra paise, e.g. ₹100 / 3 → [33.34, 33.33, 33.33].
 */
export function splitEvenly(total: number, parts: number): number[] {
  const count = Math.max(1, Math.floor(parts));
  const paise = toPaise(total);
  const base = Math.trunc(paise / count);
  let remainder = paise - base * count;
  return Array.from({ length: count }, () => {
    const extra = remainder > 0 ? 1 : 0;
    remainder -= extra;
    return fromPaise(base + extra);
  });
}

/**
 * Parses user-typed amounts like "1,250.50", "₹ 300" or "45000". Returns rupees rounded to the paisa,
 * or 0 for anything that is not a positive number.
 */
export function parseAmount(value: string | number | undefined | null): number {
  if (typeof value === 'number') return value > 0 && Number.isFinite(value) ? roundRupees(value) : 0;
  const cleaned = String(value ?? '').replace(/[^0-9.]/g, '');
  const firstDot = cleaned.indexOf('.');
  // Keep only the first decimal point: "12.5.0" → "12.50".
  const normalised = firstDot === -1 ? cleaned : cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, '');
  const n = Number(normalised);
  return n > 0 && Number.isFinite(n) ? roundRupees(n) : 0;
}

/** "₹ 1,23,456" style formatting (Indian grouping), whole rupees. */
export const formatMoney = (rupees: number, currency = '₹') =>
  `${currency} ${groupIN(rupees)}`;
