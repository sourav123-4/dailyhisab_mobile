import { clockTime, cmpNatural, groupIN, longDate, monthDay, newestFirst, shortMonth } from '../fastFormat';

describe('groupIN', () => {
  it('matches toLocaleString("en-IN") for whole numbers', () => {
    for (const n of [0, 7, 999, 1000, 12345, 100000, 1234567, 98765432, 1000000000, -98765, -1]) {
      expect(groupIN(n)).toBe(n.toLocaleString('en-IN'));
    }
  });

  it('keeps up to the given decimals like maximumFractionDigits', () => {
    for (const n of [1234.567, 12.5, 100000.1, 0.25, 99.999]) {
      expect(groupIN(n, 2)).toBe(n.toLocaleString('en-IN', { maximumFractionDigits: 2 }));
    }
  });

  it('never shows -0', () => {
    expect(groupIN(-0.3)).toBe('0');
  });
});

describe('ordering', () => {
  it('sorts the ledger newest first, then by id', () => {
    const list = [{ date: '2026-12-01', id: 'a' }, { date: '2026-12-05', id: 'b' }, { date: '2026-12-05', id: 'c' }];
    expect([...list].sort(newestFirst).map(t => t.id)).toEqual(['c', 'b', 'a']);
  });

  it('compares numbered ids by value', () => {
    expect(['m_9', 'm_10', 'm_100'].sort(cmpNatural)).toEqual(['m_9', 'm_10', 'm_100']);
  });
});

describe('dates', () => {
  it('formats without the UTC shift', () => {
    expect(longDate('2026-12-05')).toBe('Sat, 5 Dec 2026');
    expect(monthDay('2026-01-31')).toBe('Jan 31');
    expect(shortMonth('2026-03-01')).toBe('Mar');
    expect(clockTime(new Date(2026, 11, 5, 17, 4))).toBe('05:04 pm');
    expect(clockTime(new Date(2026, 11, 5, 0, 30))).toBe('12:30 am');
  });
});
