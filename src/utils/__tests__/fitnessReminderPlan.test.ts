import { buildFitnessReminderPlan } from '../fitnessReminderPlan';
import type { WorkoutSplitDay } from '../../types/fitness';

const day = (dayIndex: number, train: boolean): WorkoutSplitDay => ({
  dayIndex, dayName: String(dayIndex), splitTitle: train ? 'Upper Body' : 'Rest', targetMuscles: [], isRestDay: !train,
  exerciseIds: train ? ['arms_dumbbell_biceps_curl', 'chest_push_up'] : [],
});
// Mon, Wed, Fri training; the rest are rest days.
const split = [0, 1, 2, 3, 4, 5, 6].map(i => day(i, i === 1 || i === 3 || i === 5));
// Saturday 28 Nov 2026, 07:00.
const now = new Date(2026, 10, 28, 7, 0);
const base = { now, weeklySplit: split, proteinTargetG: 140, proteinTodayG: 0, tracksFood: false };

describe('buildFitnessReminderPlan', () => {
  it('plans a week: workouts at 8 AM on training days, a note on rest days', () => {
    const plan = buildFitnessReminderPlan(base);
    expect(plan.filter(r => r.id.startsWith('fit-workout')).map(r => r.id)).toEqual([
      'fit-workout-2026-11-30', 'fit-workout-2026-12-02', 'fit-workout-2026-12-04',
    ]);
    expect(plan.filter(r => r.id.startsWith('fit-rest'))).toHaveLength(4);
    const monday = plan.find(r => r.id === 'fit-workout-2026-11-30')!;
    expect(new Date(monday.at).getHours()).toBe(8);
    expect(monday.title).toBe('💪 Upper Body today');
  });

  it('skips a workout already done today and times that have passed', () => {
    const monday8 = new Date(2026, 10, 30, 6, 0);
    const plan = buildFitnessReminderPlan({ ...base, now: monday8, lastWorkoutDate: '2026-11-30' });
    expect(plan.some(r => r.id === 'fit-workout-2026-11-30')).toBe(false);
    const late = buildFitnessReminderPlan({ ...base, now: new Date(2026, 10, 30, 10, 0) });
    expect(late.some(r => r.id === 'fit-workout-2026-11-30')).toBe(false);
  });

  it('nudges at 8 PM only when food is tracked and protein is clearly short', () => {
    expect(buildFitnessReminderPlan({ ...base, proteinTodayG: 60 }).some(r => r.id.startsWith('fit-protein'))).toBe(false);
    const nudge = buildFitnessReminderPlan({ ...base, tracksFood: true, proteinTodayG: 100 }).find(r => r.id.startsWith('fit-protein'))!;
    expect(nudge.title).toBe('🍗 40 g protein to go today');
    expect(new Date(nudge.at).getHours()).toBe(20);
    expect(buildFitnessReminderPlan({ ...base, tracksFood: true, proteinTodayG: 125 }).some(r => r.id.startsWith('fit-protein'))).toBe(false);
  });

  it('plans nothing for workouts without a plan, and respects the plan start date', () => {
    expect(buildFitnessReminderPlan({ ...base, weeklySplit: [] })).toEqual([]);
    const plan = buildFitnessReminderPlan({ ...base, planStartDate: '2026-12-01' });
    expect(plan.some(r => r.id === 'fit-workout-2026-11-30')).toBe(false);
  });
});
