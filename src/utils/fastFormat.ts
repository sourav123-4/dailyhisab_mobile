/**
 * Fast stand-ins for locale-aware built-ins. On the phone's JS engine (Hermes) every
 * toLocaleString / toLocaleDateString / localeCompare call goes through ICU and costs 1-2 ms;
 * a screen that formats a few hundred amounts or sorts the ledger with them spent 0.2-0.5 s
 * before drawing. These give the same text for the formats the app uses, in microseconds.
 */

/** Indian digit grouping of a number: 1234567 → "12,34,567"; up to `decimals` fraction digits, trailing zeros dropped. */
export function groupIN(value: number, decimals = 0): string {
  const n = Number(value) || 0;
  const factor = 10 ** decimals;
  const rounded = Math.round(Math.abs(n) * factor) / factor;
  const negative = n < 0 && rounded !== 0;
  const whole = Math.floor(rounded);
  let frac = decimals ? String(Math.round((rounded - whole) * factor)).padStart(decimals, '0').replace(/0+$/, '') : '';
  let digits = String(whole);
  if (digits.length > 3) {
    const last3 = digits.slice(-3);
    let rest = digits.slice(0, -3);
    const parts: string[] = [];
    while (rest.length > 2) {
      parts.unshift(rest.slice(-2));
      rest = rest.slice(0, -2);
    }
    if (rest) parts.unshift(rest);
    digits = `${parts.join(',')},${last3}`;
  }
  if (frac === '') frac = '';
  return `${negative ? '-' : ''}${digits}${frac ? `.${frac}` : ''}`;
}

/** Plain string order (for ISO dates, ids, month keys): -1, 0 or 1. */
export const cmpStr = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Order of ids that end in a number (timestamps), comparing that number by value. */
export function cmpNatural(a: string, b: string) {
  const ma = /^(.*?)(\d+)$/.exec(a);
  const mb = /^(.*?)(\d+)$/.exec(b);
  if (ma && mb && ma[1] === mb[1]) {
    const da = ma[2].replace(/^0+/, '');
    const db = mb[2].replace(/^0+/, '');
    if (da.length !== db.length) return da.length < db.length ? -1 : 1;
    return cmpStr(da, db);
  }
  return cmpStr(a, b);
}

/** Newest first by date, then by id (newest id first): the ledger's display order. */
export function newestFirst<T extends { date?: string; id?: string }>(a: T, b: T) {
  const da = a.date || '';
  const db = b.date || '';
  if (da !== db) return da < db ? 1 : -1;
  return cmpStr(String(b.id || ''), String(a.id || ''));
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** A YYYY-MM-DD date (or Date) as a local Date, without the UTC shift `new Date('YYYY-MM-DD')` has. */
function asDate(value: string | Date): Date {
  if (value instanceof Date) return value;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value || '');
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(value);
}

/** "Sat, 5 Dec 2026" */
export function longDate(value: string | Date) {
  const d = asDate(value);
  return `${DAYS_SHORT[d.getDay()]}, ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

/** "Dec 5" */
export function monthDay(value: string | Date) {
  const d = asDate(value);
  return `${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}`;
}

/** "Dec" */
export function shortMonth(value: string | Date) {
  return MONTHS_SHORT[asDate(value).getMonth()];
}

/** "05:04 pm" (12-hour, two-digit hour, as en-IN shows it). */
export function clockTime(value: Date | number = new Date()) {
  const d = value instanceof Date ? value : new Date(value);
  const h = d.getHours();
  const h12 = h % 12 || 12;
  return `${String(h12).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}
