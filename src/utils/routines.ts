import type { Exercise, Routine } from '../types/fitness';

/**
 * Building a routine: exercises go in the order that trains best (big multi-joint lifts first,
 * small isolation and arm work after, core last), with hints that keep the workout balanced.
 */

const isRearDelt = (e: Exercise) => /rear|face_pull|reverse_fly/i.test(`${e.id} ${e.name}`);
const isShrug = (e: Exercise) => /shrug/i.test(e.id);
const isPress = (e: Exercise) => /press|push/i.test(`${e.id} ${e.name}`);
const isFrontRaise = (e: Exercise) => /front_raise|front raise/i.test(`${e.id} ${e.name}`);
const isTriceps = (e: Exercise) => /tricep|dip|skull|kickback|close.grip|diamond|overhead.*extension/i.test(`${e.id} ${e.name}`);
const isBiceps = (e: Exercise) => /curl|chin/i.test(`${e.id} ${e.name}`) && !/wrist|leg/i.test(`${e.id} ${e.name}`);

/** Lower rank goes first. */
export function rankOf(e: Exercise): number {
  const compound = e.mechanics === 'compound';
  if (e.muscleGroup === 'abs') return 7;
  if (compound && (e.muscleGroup === 'legs' || e.muscleGroup === 'chest' || e.muscleGroup === 'back' || e.muscleGroup === 'fullbody')) return 0;
  if (compound && e.muscleGroup === 'shoulders') return 1;
  if (compound && e.muscleGroup === 'arms') return 2;
  if (e.muscleGroup === 'shoulders') return 3;
  if (e.muscleGroup === 'back' || e.muscleGroup === 'chest') return 4;
  if (e.muscleGroup === 'legs') return 5;
  return 6;
}

/** Ids in training order; exercises of the same kind keep the order they were picked in. */
export function orderExercises(ids: string[], db: readonly Exercise[]): string[] {
  const byId = new Map(db.map(e => [e.id, e]));
  return ids
    .map((id, i) => ({ id, i, rank: byId.has(id) ? rankOf(byId.get(id)!) : 9 }))
    .sort((a, b) => a.rank - b.rank || a.i - b.i)
    .map(x => x.id);
}

export type RoutineHint = { level: 'warn' | 'info' | 'good'; text: string; addId?: string };

/** What to watch in a routine, most important first. */
export function balanceHints(ids: string[], targets: Routine['targets'], db: readonly Exercise[]): RoutineHint[] {
  const ex = ids.map(id => db.find(e => e.id === id)).filter((e): e is Exercise => !!e);
  if (!ex.length) return [];
  const hints: RoutineHint[] = [];
  const pushes = ex.filter(e => e.muscleGroup === 'chest' || (e.muscleGroup === 'shoulders' && !isRearDelt(e) && !isShrug(e)));
  const backs = ex.filter(e => e.muscleGroup === 'back');
  const frontShoulder = ex.filter(e => e.muscleGroup === 'chest' || (e.muscleGroup === 'shoulders' && (isPress(e) || isFrontRaise(e)))).length;
  const sets = ex.reduce((n, e) => n + (targets[e.id]?.sets || e.defaultSets || 3), 0);
  const has = (g: Exercise['muscleGroup']) => ex.some(e => e.muscleGroup === g);
  const upper = has('chest') || has('back') || has('shoulders') || has('arms');

  if (pushes.length > 0 && backs.length === 0) {
    hints.push({ level: 'warn', text: 'No back exercise yet. Add a row so pushing and pulling stay balanced (it protects your shoulders).', addId: 'back_bent_over_row' });
  }
  if (frontShoulder >= 4) {
    hints.push({ level: 'warn', text: 'Your front shoulders work in every press and push-up. That is already a lot; skip extra presses or front raises.' });
  }
  if (has('shoulders') && pushes.length >= 2 && !ex.some(isRearDelt) && backs.length < 2) {
    hints.push({ level: 'info', text: 'Add a rear-delt fly for the back of the shoulders, which presses miss.', addId: 'shoulders_face_pulls' });
  }
  if (ex.some(isBiceps) && !ex.some(isTriceps)) hints.push({ level: 'info', text: 'Biceps but no triceps: add one so both sides of the arm grow evenly.', addId: 'arms_dumbbell_tricep_kickback' });
  if (ex.some(isTriceps) && !ex.some(isBiceps) && backs.length === 0) hints.push({ level: 'info', text: 'Triceps but nothing for biceps: add a curl or a row.', addId: 'arms_dumbbell_biceps_curl' });
  if (!ex.some(e => e.mechanics === 'compound')) hints.push({ level: 'info', text: 'Start with a big exercise (push-up, row, squat): it trains more muscle in less time.' });
  if (ex.length > 9 || sets > 26) hints.push({ level: 'warn', text: `${ex.length} exercises, ${sets} sets: a long session. 6–8 exercises (about 20 sets) is plenty.` });
  if (upper && !has('legs')) hints.push({ level: 'info', text: 'No legs here, which is fine: give them their own day (squats, lunges).' });
  if (!hints.some(h => h.level === 'warn') && ex.length >= 4) hints.unshift({ level: 'good', text: 'Nicely balanced ✓' });
  return hints;
}

/** Muscle groups the routine trains, with how many exercises hit each. */
export function coverage(ids: string[], db: readonly Exercise[]): { group: Exercise['muscleGroup']; count: number }[] {
  const counts = new Map<Exercise['muscleGroup'], number>();
  ids.forEach(id => {
    const e = db.find(x => x.id === id);
    if (e) counts.set(e.muscleGroup, (counts.get(e.muscleGroup) || 0) + 1);
  });
  return [...counts.entries()].map(([group, count]) => ({ group, count }));
}

/** About how long it takes: each set ~45 s of work plus its rest, and a few minutes to warm up. */
export function estimateMinutes(ids: string[], targets: Routine['targets'], db: readonly Exercise[]): number {
  const secs = ids.reduce((t, id) => {
    const e = db.find(x => x.id === id);
    const sets = targets[id]?.sets || e?.defaultSets || 3;
    return t + sets * (45 + Math.min(e?.restSeconds || 75, 120));
  }, 0);
  return ids.length ? Math.round(secs / 60) + 5 : 0;
}

/** "3 × 12", the target format a workout starts from. */
export const prescriptionOf = (t: { sets: number; reps: number }) => `${t.sets} × ${t.reps}`;

/** Default target for a newly picked exercise: 3 sets of its usual reps. */
export const defaultTarget = (e: Exercise | undefined) => ({ sets: 3, reps: Math.min(20, e?.defaultReps || 12) });

/** The routine planned for a day (the first one listing that day). */
export const routineForDay = (routines: readonly Routine[], dayIndex: number) => routines.find(r => r.days.includes(dayIndex));

export const DAY_LETTERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const daysLabel = (days: number[]) =>
  days.length === 7 ? 'Every day' : days.length ? [...days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map(d => DAY_LETTERS[d]).join(', ') : 'Any day';

/** Ready-made routines anyone can add and then change. The first is the dumbbell upper-body day. */
export const ROUTINE_TEMPLATES: Omit<Routine, 'id' | 'createdAt'>[] = [
  {
    name: 'Dumbbell upper body',
    exerciseIds: [
      'chest_push_up',
      'back_bent_over_row',
      'shoulders_barbell_overhead_press',
      'shoulders_dumbbell_lateral_raise',
      'shoulders_face_pulls',
      'arms_dumbbell_biceps_curl',
      'arms_dumbbell_tricep_kickback',
    ],
    targets: {
      chest_push_up: { sets: 3, reps: 15 },
      back_bent_over_row: { sets: 3, reps: 10 },
      shoulders_barbell_overhead_press: { sets: 3, reps: 10 },
      shoulders_dumbbell_lateral_raise: { sets: 3, reps: 12 },
      shoulders_face_pulls: { sets: 3, reps: 12 },
      arms_dumbbell_biceps_curl: { sets: 3, reps: 10 },
      arms_dumbbell_tricep_kickback: { sets: 3, reps: 12 },
    },
    days: [1, 4],
  },
];
