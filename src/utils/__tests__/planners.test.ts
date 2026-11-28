import { formatRecordDate, localDateISO, nextStreakDays } from '../date';
import { ALL_GEAR, buildWeeklyPlan, canDoExercise, estimateWorkoutMinutes, planToSplit } from '../workoutPlanner';

describe('dates', () => {
  it('uses the local day, not UTC', () => {
    expect(localDateISO(new Date(2026, 0, 1, 0, 30))).toBe('2026-01-01');
  });
  it('continues a streak only from yesterday', () => {
    expect(nextStreakDays('2026-11-27', 4, '2026-11-28')).toBe(5);
    expect(nextStreakDays('2026-11-28', 4, '2026-11-28')).toBe(4);
    expect(nextStreakDays('2026-11-25', 4, '2026-11-28')).toBe(1);
    expect(nextStreakDays('2026-02-28', 2, '2026-03-01')).toBe(3);
  });
  it('labels record dates', () => {
    const now = new Date(2026, 10, 28);
    expect(formatRecordDate('2026-11-28', now).label).toBe('Today');
    expect(formatRecordDate('2026-11-27', now).label).toBe('Yesterday');
    expect(formatRecordDate('2025-10-31', now).label).toBe('31 Oct 2025');
  });
});

describe('buildWeeklyPlan', () => {
  const gearSets: Array<[string, any[]]> = [['bodyweight only', []], ['full gym', ALL_GEAR]];
  for (const [label, gear] of gearSets) {
    for (const days of [2, 3, 4, 5, 6]) {
      it(`${label}, ${days} days: right number of days, only doable exercises`, () => {
        const plan = buildWeeklyPlan({ gear, days, goal: 'muscle_gain', experience: 'beginner' } as any);
        const training = plan.days.filter(Boolean);
        expect(training).toHaveLength(days);
        for (const day of training) {
          expect(day!.exercises.length).toBeGreaterThan(0);
          for (const ex of day!.exercises) expect(canDoExercise(ex.id, gear)).toBe(true);
        }
        expect(planToSplit(plan)).toHaveLength(7);
      });
    }
  }

  it('respects the chosen training days', () => {
    const plan = buildWeeklyPlan({ gear: ALL_GEAR, days: 3, goal: 'weight_loss', experience: 'beginner', trainingDays: [1, 3, 5] } as any);
    expect(plan.days.map((d, i) => (d ? i : -1)).filter(i => i >= 0)).toEqual([1, 3, 5]);
  });

  it('keeps sessions near the time limit', () => {
    const plan = buildWeeklyPlan({ gear: ALL_GEAR, days: 4, goal: 'muscle_gain', experience: 'intermediate', maxMinutes: 30 } as any);
    for (const day of plan.days.filter(Boolean)) {
      const mins = estimateWorkoutMinutes(day!.exercises.map(e => e.id), Object.fromEntries(day!.exercises.map(e => [e.id, e.prescription])));
      expect(mins).toBeLessThanOrEqual(36);
    }
  });
});
