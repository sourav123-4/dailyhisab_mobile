import type { WorkoutSplitDay } from '../types/fitness';

/**
 * Exercises taken out of the library because no human video demo exists for them, and the
 * exercise that takes each one's place in plans saved before the change.
 */
export const RETIRED_EXERCISES: Record<string, string> = {
  arms_dumbbell_concentration_curl: 'arms_incline_dumbbell_curl',
  arms_dumbbell_zottman_curl: 'arms_dumbbell_hammer_curl',
  arms_dumbbell_reverse_curl: 'arms_towel_reverse_curl',
  back_dumbbell_two_arm_row: 'back_bent_over_row',
  back_dumbbell_pullover: 'back_towel_floor_pulldown',
  chest_dumbbell_floor_press: 'chest_push_up',
  chest_dumbbell_floor_fly: 'chest_dumbbell_squeeze_press',
  chest_dumbbell_fly: 'chest_incline_dumbbell_press',
  shoulders_dumbbell_upright_row: 'shoulders_dumbbell_lateral_raise',
  abs_bicycle_crunch: 'abs_v_up',
  abs_dead_bug: 'abs_scissor_kick',
  abs_side_plank: 'abs_plank_leg_lift',
};

/** A saved plan with retired exercises swapped for their replacements (no duplicates in a day). */
export function migrateRetiredExercises(split: WorkoutSplitDay[]): WorkoutSplitDay[] {
  return split.map(day => {
    if (!day.exerciseIds?.some(id => id in RETIRED_EXERCISES)) return day;
    const exerciseIds: string[] = [];
    const prescriptions = { ...(day.prescriptions || {}) };
    for (const id of day.exerciseIds) {
      const next = RETIRED_EXERCISES[id] ?? id;
      // The old target (e.g. a light-dumbbell rep range) may not suit the replacement, so the
      // replacement falls back to its own default sets and reps.
      if (next !== id) delete prescriptions[id];
      if (!exerciseIds.includes(next)) exerciseIds.push(next);
    }
    return { ...day, exerciseIds, prescriptions };
  });
}
