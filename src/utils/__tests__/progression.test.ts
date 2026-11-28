import { parseRepRange, suggestNext } from '../progression';

const sets = (kg: number, ...reps: number[]) => reps.map(r => ({ weightKg: kg, reps: r, isCompleted: true }));

describe('parseRepRange', () => {
  it('reads plan targets', () => {
    expect(parseRepRange('3 × 8–12')).toEqual([8, 12]);
    expect(parseRepRange('4 × 20-30 slow')).toEqual([20, 30]);
    expect(parseRepRange('3 × 15')).toEqual([15, 15]);
    expect(parseRepRange('3 rounds × 10–15')).toEqual([10, 15]);
  });
  it('ignores timed targets', () => {
    expect(parseRepRange('3 × 30–60 s')).toBeNull();
    expect(parseRepRange(undefined)).toBeNull();
  });
});

describe('suggestNext', () => {
  it('adds a rep inside the range', () => {
    const t = suggestNext({ lastSets: sets(2.5, 22, 22, 22), prescription: '3 × 20–30 slow', equipment: 'dumbbell', ownedKg: [2.5] });
    expect(t).toMatchObject({ weightKg: 2.5, reps: 23 });
    expect(t?.message).toBe('Last 3 × 22 at 2.5 kg → try 23 reps today');
  });

  it('moves up to the next owned dumbbell at the top of the range', () => {
    const t = suggestNext({ lastSets: sets(2.5, 30, 30, 31), prescription: '3 × 20–30', equipment: 'dumbbell', ownedKg: [5, 2.5] });
    expect(t).toMatchObject({ weightKg: 5, reps: 20 });
  });

  it('keeps adding reps with the heaviest dumbbell owned', () => {
    const t = suggestNext({ lastSets: sets(2.5, 30, 30, 30), prescription: '3 × 20–30', equipment: 'dumbbell', ownedKg: [2.5] });
    expect(t).toMatchObject({ weightKg: 2.5, reps: 31 });
  });

  it('uses the weakest set, and holds when below the range', () => {
    expect(suggestNext({ lastSets: sets(10, 12, 9, 8), prescription: '3 × 8–12', equipment: 'barbell' })).toMatchObject({ weightKg: 10, reps: 9 });
    expect(suggestNext({ lastSets: sets(10, 7, 6), prescription: '3 × 8–12', equipment: 'barbell' })).toMatchObject({ weightKg: 10, reps: 8 });
  });

  it('steps barbells by 2.5 kg and bodyweight by reps', () => {
    expect(suggestNext({ lastSets: sets(20, 12, 12), prescription: '3 × 8–12', equipment: 'barbell' })).toMatchObject({ weightKg: 22.5, reps: 8 });
    expect(suggestNext({ lastSets: sets(0, 15, 15), prescription: '3 × 10–15', equipment: 'bodyweight' })).toMatchObject({ weightKg: 0, reps: 16 });
  });

  it('ignores warm-ups and unfinished sets, and needs a finished set', () => {
    expect(suggestNext({ lastSets: [{ weightKg: 2.5, reps: 5, isCompleted: false }] })).toBeNull();
    const t = suggestNext({ lastSets: [{ weightKg: 1, reps: 30, isCompleted: true, isWarmup: true }, ...sets(5, 10)], prescription: '3 × 8–12', equipment: 'dumbbell', ownedKg: [5, 7.5] });
    expect(t).toMatchObject({ weightKg: 5, reps: 11 });
  });
});
