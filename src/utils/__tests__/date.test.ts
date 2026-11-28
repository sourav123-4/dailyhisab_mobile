import { formatRecordDate, shiftDateISO } from '../date';

describe('shiftDateISO', () => {
  it('goes back across month and year ends', () => {
    expect(shiftDateISO('2026-11-28', -1)).toBe('2026-11-27');
    expect(shiftDateISO('2026-12-01', -1)).toBe('2026-11-30');
    expect(shiftDateISO('2026-01-01', -1)).toBe('2025-12-31');
    expect(shiftDateISO('2028-03-01', -1)).toBe('2028-02-29');
  });

  it('returns the same day for 0 and goes forward', () => {
    expect(shiftDateISO('2026-11-28', 0)).toBe('2026-11-28');
    expect(shiftDateISO('2026-11-30', 1)).toBe('2026-12-01');
  });

  it('labels the shifted days for the food log', () => {
    const now = new Date(2026, 10, 28, 9, 0);
    expect(formatRecordDate(shiftDateISO('2026-11-28', -1), now).label).toBe('Yesterday');
    expect(formatRecordDate(shiftDateISO('2026-11-28', -3), now).label).toBe('25 Nov');
  });
});
