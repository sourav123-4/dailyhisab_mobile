import { addWater, waterOn } from '../water';

const base = { todayWaterMl: 0, waterLogDate: '2026-11-28', waterHistory: undefined as Record<string, number> | undefined };

describe('water log', () => {
  it('adds to today like before', () => {
    const p = addWater(addWater(base, 250, '2026-11-28', '2026-11-28'), 500, '2026-11-28', '2026-11-28');
    expect(p.todayWaterMl).toBe(750);
    expect(waterOn(p, '2026-11-28')).toBe(750);
  });

  it('adds to an earlier day without touching today', () => {
    const today = addWater(base, 500, '2026-11-28', '2026-11-28');
    const p = addWater(today, 1000, '2026-11-27', '2026-11-28');
    expect(waterOn(p, '2026-11-27')).toBe(1000);
    expect(p.todayWaterMl).toBe(500);
  });

  it('keeps the old day when the date has moved on', () => {
    const yesterday = { todayWaterMl: 2000, waterLogDate: '2026-11-27', waterHistory: undefined };
    const p = addWater(yesterday, 250, '2026-11-28', '2026-11-28');
    expect(waterOn(p, '2026-11-27')).toBe(2000);
    expect(p.todayWaterMl).toBe(250);
    expect(p.waterLogDate).toBe('2026-11-28');
  });

  it('a stale today value is not shown for the new day', () => {
    expect(waterOn({ todayWaterMl: 2000, waterLogDate: '2026-11-27' }, '2026-11-28')).toBe(0);
  });

  it('never goes below zero and drops days older than the history window', () => {
    const p = addWater({ ...base, waterHistory: { '2026-08-01': 900 } }, -250, '2026-11-28', '2026-11-28');
    expect(p.todayWaterMl).toBe(0);
    expect(p.waterHistory).toEqual({});
  });
});
