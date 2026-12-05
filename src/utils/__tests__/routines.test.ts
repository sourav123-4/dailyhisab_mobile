import { EXERCISES_DATABASE as DB } from '../../data/exercisesData';
import { balanceHints, coverage, daysLabel, estimateMinutes, orderExercises, ROUTINE_TEMPLATES, routineForDay } from '../routines';

const mine = ROUTINE_TEMPLATES[0];

describe('the dumbbell upper-body routine', () => {
  it('uses exercises that exist', () => {
    mine.exerciseIds.forEach(id => expect(DB.some(e => e.id === id)).toBe(true));
  });

  it('is already in the best order and balanced', () => {
    expect(orderExercises(mine.exerciseIds, DB)).toEqual(mine.exerciseIds);
    // Picked in any order, the big lifts still come first and arms last.
    const shuffled = orderExercises([...mine.exerciseIds].reverse(), DB);
    expect(shuffled.slice(0, 2).sort()).toEqual(['back_bent_over_row', 'chest_push_up']);
    expect(shuffled.slice(-2).sort()).toEqual(['arms_dumbbell_biceps_curl', 'arms_dumbbell_tricep_kickback']);
    const hints = balanceHints(mine.exerciseIds, mine.targets, DB);
    expect(hints[0]).toEqual({ level: 'good', text: 'Nicely balanced ✓' });
    expect(hints.some(h => h.level === 'warn')).toBe(false);
  });

  it('takes about 50 minutes and covers chest, back, shoulders and arms', () => {
    const min = estimateMinutes(mine.exerciseIds, mine.targets, DB);
    expect(min).toBeGreaterThan(35);
    expect(min).toBeLessThan(65);
    expect(coverage(mine.exerciseIds, DB).map(c => c.group).sort()).toEqual(['arms', 'back', 'chest', 'shoulders']);
  });
});

describe('balanceHints', () => {
  const ids = ['chest_push_up', 'arms_dumbbell_biceps_curl', 'arms_dumbbell_tricep_kickback', 'shoulders_barbell_overhead_press', 'shoulders_dumbbell_lateral_raise'];

  it('the original five: asks for back work, with a one-tap row', () => {
    const hints = balanceHints(ids, {}, DB);
    expect(hints[0]).toMatchObject({ level: 'warn', addId: 'back_bent_over_row' });
    expect(hints.some(h => h.addId === 'shoulders_face_pulls')).toBe(true);
  });

  it('too much front-shoulder pressing is flagged', () => {
    const presses = ['chest_push_up', 'chest_dumbbell_bench_press', 'shoulders_barbell_overhead_press', 'shoulders_arnold_press', 'back_bent_over_row'];
    expect(balanceHints(presses, {}, DB).some(h => h.text.startsWith('Your front shoulders'))).toBe(true);
  });

  it('biceps without triceps, and very long sessions', () => {
    expect(balanceHints(['back_bent_over_row', 'arms_dumbbell_biceps_curl'], {}, DB).some(h => h.addId === 'arms_dumbbell_tricep_kickback')).toBe(true);
    const many = DB.filter(e => e.muscleGroup !== 'abs').slice(0, 11).map(e => e.id);
    expect(balanceHints(many, {}, DB).some(h => h.text.includes('long session'))).toBe(true);
  });
});

describe('orderExercises', () => {
  it('big lifts first, arms after, core last', () => {
    expect(orderExercises(['abs_plank_hold', 'arms_dumbbell_biceps_curl', 'legs_barbell_squat', 'shoulders_dumbbell_lateral_raise'], DB))
      .toEqual(['legs_barbell_squat', 'shoulders_dumbbell_lateral_raise', 'arms_dumbbell_biceps_curl', 'abs_plank_hold']);
  });
});

describe('days', () => {
  it('labels and finds the routine for a day', () => {
    expect(daysLabel([4, 1])).toBe('Mon, Thu');
    expect(daysLabel([0, 1, 2, 3, 4, 5, 6])).toBe('Every day');
    const r = { ...mine, id: 'r1', createdAt: '2026-12-05' };
    expect(routineForDay([r], 1)?.id).toBe('r1');
    expect(routineForDay([r], 2)).toBeUndefined();
  });
});
