import type { Difficulty, Exercise, FocusArea, GearId, MuscleGroup, TrainingLocation, WeightGoal, WorkoutSplitDay } from '../types/fitness';
import { EXERCISES_DATABASE } from '../data/exercisesData';

/**
 * Builds a full weekly workout plan from what the person actually has: bodyweight at home,
 * a few pieces of equipment, or a whole gym. Each training slot ("horizontal press", "hinge"…)
 * lists exercises best-first; the first one the person's equipment allows is used.
 */

export const GEAR_OPTIONS: { id: GearId; label: string; emoji: string; hint: string }[] = [
  { id: 'dumbbells', label: 'Dumbbells', emoji: '🏋️', hint: 'Any pair, fixed or adjustable' },
  { id: 'kettlebell', label: 'Kettlebell', emoji: '🔔', hint: 'Works for swings, squats, rows' },
  { id: 'bench', label: 'Bench', emoji: '🛋️', hint: 'Flat or incline workout bench' },
  { id: 'pullup_bar', label: 'Pull-up bar', emoji: '🚪', hint: 'Doorway or wall-mounted bar' },
  { id: 'dip_station', label: 'Dip bars', emoji: '🤸', hint: 'Parallel bars or dip station' },
  { id: 'barbell', label: 'Barbell & plates', emoji: '🏗️', hint: 'Olympic or standard bar' },
  { id: 'cable', label: 'Cable machine', emoji: '🎛️', hint: 'Pulley tower with attachments' },
  { id: 'machines', label: 'Gym machines', emoji: '⚙️', hint: 'Calf raise, back extension…' },
];

export const ALL_GEAR: GearId[] = GEAR_OPTIONS.map(g => g.id);

export const LOCATION_DEFAULT_GEAR: Record<TrainingLocation, GearId[]> = {
  gym: ALL_GEAR,
  home: [],
  other: [],
};

/** Alternatives: the exercise is possible if every item of any one list is available. [] = no equipment. */
const NEEDS: Record<string, GearId[][]> = {
  chest_barbell_bench_press: [['barbell', 'bench']],
  chest_incline_dumbbell_press: [['dumbbells', 'bench']],
  chest_cable_crossover_fly: [['dip_station']],
  shoulders_barbell_overhead_press: [['dumbbells']],
  shoulders_arnold_press: [['dumbbells']],
  shoulders_dumbbell_lateral_raise: [['dumbbells']],
  shoulders_face_pulls: [['dumbbells']],
  shoulders_front_raise: [['dumbbells'], ['kettlebell']],
  back_lat_pulldown: [['pullup_bar']],
  arms_barbell_curl: [['pullup_bar']],
  abs_hanging_leg_raise: [['pullup_bar']],
  back_bent_over_row: [['dumbbells'], ['kettlebell']],
  back_barbell_deadlift: [['dumbbells']],
  back_hyperextension: [['machines']],
  arms_dumbbell_hammer_curl: [['dumbbells'], ['kettlebell']],
  arms_skullcrushers: [['dumbbells']],
  arms_cable_tricep_pushdown: [['dip_station']],
  arms_cable_hammer_curl: [['cable']],
  abs_dumbbell_side_bend: [['dumbbells'], ['kettlebell']],
  legs_barbell_squat: [['dumbbells'], ['kettlebell']],
  legs_romanian_deadlift: [['dumbbells'], ['kettlebell']],
  legs_standing_calf_raise: [['dumbbells']],
  legs_barbell_calf_raise: [['barbell']],
  legs_lever_seated_calf_raise: [['machines']],
  fullbody_dumbbell_clean_press: [['dumbbells']],
  arms_dumbbell_biceps_curl: [['dumbbells']],
  arms_dumbbell_concentration_curl: [['dumbbells']],
  arms_dumbbell_zottman_curl: [['dumbbells']],
  arms_dumbbell_reverse_curl: [['dumbbells']],
  arms_dumbbell_wrist_curl: [['dumbbells']],
  arms_dumbbell_tricep_kickback: [['dumbbells']],
  arms_dumbbell_overhead_extension: [['dumbbells'], ['kettlebell']],
  shoulders_dumbbell_upright_row: [['dumbbells'], ['kettlebell']],
  shoulders_dumbbell_shrug: [['dumbbells']],
  back_dumbbell_two_arm_row: [['dumbbells']],
  back_dumbbell_pullover: [['dumbbells']],
  chest_dumbbell_floor_press: [['dumbbells']],
  chest_dumbbell_floor_fly: [['dumbbells']],
  chest_dumbbell_squeeze_press: [['dumbbells']],
  chest_dumbbell_bench_press: [['dumbbells', 'bench']],
  chest_dumbbell_fly: [['dumbbells', 'bench']],
  back_chin_up: [['pullup_bar']],
  legs_dumbbell_sumo_squat: [['dumbbells'], ['kettlebell']],
  legs_dumbbell_single_leg_calf_raise: [['dumbbells']],
};

export function canDoExercise(id: string, gear: GearId[]): boolean {
  const options = NEEDS[id];
  if (!options) {
    const ex = EXERCISES_DATABASE.find(e => e.id === id);
    return !!ex && ex.equipment === 'bodyweight';
  }
  return options.some(needs => needs.every(n => gear.includes(n)));
}

type Role =
  | 'chest_press' | 'chest_second' | 'shoulder_press' | 'shoulder_side' | 'rear_delt'
  | 'vertical_pull' | 'row' | 'biceps' | 'biceps2' | 'triceps' | 'triceps2'
  | 'quads' | 'hinge' | 'glutes' | 'single_leg' | 'calves' | 'core' | 'plank' | 'finisher';

const CANDIDATES: Record<Role, string[]> = {
  chest_press: ['chest_barbell_bench_press', 'chest_dumbbell_bench_press', 'chest_incline_dumbbell_press', 'chest_dumbbell_floor_press', 'chest_push_up', 'chest_incline_push_up'],
  chest_second: ['chest_incline_dumbbell_press', 'chest_dumbbell_fly', 'chest_cable_crossover_fly', 'chest_dumbbell_squeeze_press', 'chest_dumbbell_floor_fly', 'chest_decline_push_up', 'chest_wide_push_up', 'chest_push_up', 'chest_incline_push_up'],
  shoulder_press: ['shoulders_barbell_overhead_press', 'shoulders_arnold_press', 'shoulders_pike_push_up'],
  shoulder_side: ['shoulders_dumbbell_lateral_raise', 'shoulders_dumbbell_upright_row', 'shoulders_front_raise', 'shoulders_pike_push_up'],
  rear_delt: ['shoulders_face_pulls', 'back_superman_row'],
  vertical_pull: ['back_lat_pulldown', 'back_chin_up', 'arms_barbell_curl', 'back_dumbbell_pullover', 'back_chair_inverted_row', 'back_towel_floor_pulldown'],
  row: ['back_bent_over_row', 'back_dumbbell_two_arm_row', 'back_chair_inverted_row', 'back_superman_row', 'back_towel_seated_row'],
  biceps: ['arms_dumbbell_biceps_curl', 'arms_dumbbell_hammer_curl', 'arms_cable_hammer_curl', 'arms_barbell_curl', 'arms_incline_dumbbell_curl'],
  biceps2: ['arms_dumbbell_hammer_curl', 'arms_dumbbell_concentration_curl', 'arms_cable_hammer_curl', 'arms_dumbbell_zottman_curl', 'arms_incline_dumbbell_curl'],
  triceps: ['arms_skullcrushers', 'arms_cable_tricep_pushdown', 'arms_dumbbell_overhead_extension', 'arms_chair_dip', 'arms_overhead_tricep_extension'],
  triceps2: ['arms_dumbbell_tricep_kickback', 'arms_dumbbell_overhead_extension', 'arms_cable_tricep_pushdown', 'arms_close_grip_push_up', 'arms_chair_dip'],
  quads: ['legs_barbell_squat', 'legs_dumbbell_sumo_squat', 'legs_bodyweight_squat'],
  hinge: ['legs_romanian_deadlift', 'back_barbell_deadlift', 'legs_single_leg_deadlift', 'legs_hip_thrust'],
  glutes: ['legs_hip_thrust', 'back_hyperextension', 'legs_glute_bridge', 'legs_single_leg_deadlift'],
  single_leg: ['legs_leg_extension', 'legs_reverse_lunge', 'legs_walking_lunge', 'legs_step_up', 'legs_side_lunge'],
  calves: ['legs_lever_seated_calf_raise', 'legs_barbell_calf_raise', 'legs_standing_calf_raise', 'legs_dumbbell_single_leg_calf_raise', 'legs_bodyweight_calf_raise'],
  core: ['abs_hanging_leg_raise', 'abs_lying_leg_raise', 'abs_cable_woodchopper', 'abs_bicycle_crunch', 'abs_straight_arm_crunch', 'abs_dead_bug', 'abs_flutter_kicks', 'abs_dumbbell_side_bend'],
  plank: ['abs_plank_hold', 'abs_side_plank'],
  finisher: ['fullbody_dumbbell_clean_press', 'fullbody_burpee', 'abs_mountain_climber', 'fullbody_jumping_jack'],
};

export const FOCUS_OPTIONS: { id: FocusArea; label: string; emoji: string }[] = [
  { id: 'biceps', label: 'Biceps', emoji: '💪' },
  { id: 'triceps', label: 'Triceps', emoji: '🦾' },
  { id: 'shoulders', label: 'Shoulders', emoji: '🏔️' },
  { id: 'back', label: 'Back', emoji: '🦅' },
  { id: 'chest', label: 'Chest', emoji: '🛡️' },
  { id: 'legs', label: 'Legs', emoji: '🦵' },
  { id: 'abs', label: 'Abs', emoji: '🔥' },
];

export const SESSION_OPTIONS = [30, 40, 45, 60, 75] as const;

/** Every exercise in the library for each focus area, strongest first. */
const FOCUS_POOLS: Record<FocusArea, string[]> = {
  biceps: ['arms_dumbbell_biceps_curl', 'arms_dumbbell_hammer_curl', 'arms_dumbbell_concentration_curl', 'arms_dumbbell_zottman_curl', 'arms_dumbbell_reverse_curl', 'arms_barbell_curl', 'arms_cable_hammer_curl', 'arms_incline_dumbbell_curl'],
  triceps: ['arms_skullcrushers', 'arms_dumbbell_overhead_extension', 'arms_dumbbell_tricep_kickback', 'arms_cable_tricep_pushdown', 'arms_close_grip_push_up', 'arms_overhead_tricep_extension', 'arms_chair_dip'],
  shoulders: ['shoulders_barbell_overhead_press', 'shoulders_arnold_press', 'shoulders_dumbbell_lateral_raise', 'shoulders_dumbbell_upright_row', 'shoulders_face_pulls', 'shoulders_front_raise', 'shoulders_dumbbell_shrug', 'shoulders_pike_push_up'],
  // Upper-back pulls only; hinges (deadlifts, back extensions) belong to leg days.
  back: ['back_bent_over_row', 'back_dumbbell_two_arm_row', 'back_lat_pulldown', 'back_chin_up', 'back_dumbbell_pullover', 'back_chair_inverted_row', 'back_superman_row', 'back_towel_seated_row', 'back_towel_floor_pulldown', 'shoulders_face_pulls'],
  chest: ['chest_barbell_bench_press', 'chest_dumbbell_bench_press', 'chest_incline_dumbbell_press', 'chest_dumbbell_floor_press', 'chest_dumbbell_fly', 'chest_dumbbell_squeeze_press', 'chest_dumbbell_floor_fly', 'chest_cable_crossover_fly', 'chest_push_up', 'chest_wide_push_up', 'chest_decline_push_up', 'chest_incline_push_up'],
  legs: ['legs_barbell_squat', 'legs_romanian_deadlift', 'legs_reverse_lunge', 'legs_hip_thrust', 'legs_step_up', 'legs_leg_extension', 'legs_bodyweight_squat', 'legs_single_leg_deadlift', 'legs_dumbbell_sumo_squat', 'legs_walking_lunge', 'legs_side_lunge', 'legs_glute_bridge', 'legs_dumbbell_single_leg_calf_raise'],
  abs: ['abs_hanging_leg_raise', 'abs_cable_woodchopper', 'abs_plank_hold', 'abs_straight_arm_crunch', 'abs_dumbbell_side_bend', 'abs_lying_leg_raise', 'abs_bicycle_crunch', 'abs_dead_bug', 'abs_flutter_kicks', 'abs_side_plank', 'abs_mountain_climber'],
};

const ROLE_AREA: Partial<Record<Role, FocusArea>> = {
  chest_press: 'chest', chest_second: 'chest',
  shoulder_press: 'shoulders', shoulder_side: 'shoulders', rear_delt: 'shoulders',
  vertical_pull: 'back', row: 'back',
  biceps: 'biceps', biceps2: 'biceps', triceps: 'triceps', triceps2: 'triceps',
  quads: 'legs', hinge: 'legs', glutes: 'legs', single_leg: 'legs', calves: 'legs',
  core: 'abs', plank: 'abs',
};

/** Which workout groups each focus area belongs to (arms days cover biceps and triceps). */
const AREA_GROUP: Record<FocusArea, MuscleGroup> = {
  biceps: 'arms', triceps: 'arms', shoulders: 'shoulders', back: 'back', chest: 'chest', legs: 'legs', abs: 'abs',
};

/** Rough minutes for one exercise: each set ~40 s of work plus the rest, and a minute to set up. */
export function estimateExerciseMinutes(id: string, prescription?: string): number {
  const ex = EXERCISES_DATABASE.find(e => e.id === id);
  const sets = Number(prescription?.match(/^(\d+)/)?.[1]) || ex?.defaultSets || 3;
  const rest = Math.min(ex?.restSeconds ?? 75, 90);
  const perSide = prescription?.includes('each side') ? 1.6 : 1;
  const work = prescription?.includes('slow') ? 65 : 40;
  return sets * ((work * perSide + rest) / 60) + 1;
}

export const WARM_UP_MINUTES = 5;

/** Estimated length of a whole workout, warm-up included, rounded to 5 minutes. */
export function estimateWorkoutMinutes(exerciseIds: string[], prescriptions?: Record<string, string>): number {
  const total = WARM_UP_MINUTES + exerciseIds.reduce((sum, id) => sum + estimateExerciseMinutes(id, prescriptions?.[id]), 0);
  return Math.max(10, Math.round(total / 5) * 5);
}

/**
 * Dumbbell weight (kg, per hand) at which normal strength rep ranges work for an intermediate
 * lifter. Below it the load is "light": growth then comes from high reps taken close to
 * failure with a slow lowering phase.
 */
export function lightLoadThresholdKg(id: string): number | null {
  const ex = EXERCISES_DATABASE.find(e => e.id === id);
  if (!ex || (ex.equipment !== 'dumbbell' && ex.equipment !== 'kettlebell')) return null;
  if (/lateral|front_raise|face_pull|rear/.test(id)) return 4;
  if (/curl|skull|tricep|kickback|extension|side_bend|shrug|pullover|fly|calf/.test(id)) return 7.5;
  return 12; // presses, rows, squats, deadlifts, cleans
}

/** Rep target for a given dumbbell weight on an exercise, or null when the weight is not light. */
export function lightLoadReps(id: string, kg: number): { reps: string; note: string } | null {
  const threshold = lightLoadThresholdKg(id);
  if (!threshold || kg <= 0 || kg >= threshold) return null;
  const veryLight = kg < threshold * 0.5;
  return veryLight
    ? { reps: '20–30', note: 'Very light for this move: slow 3 s down, 1 s squeeze at the top, last set to failure.' }
    : { reps: '15–20', note: 'Light for this move: lower slowly (3 s) and stop 0–1 rep short of failure.' };
}

const EASY = new Set(['chest_incline_push_up']);
const isLoaded = (id: string) => EXERCISES_DATABASE.find(e => e.id === id)?.equipment !== 'bodyweight';
const difficultyOf = (id: string) => EXERCISES_DATABASE.find(e => e.id === id)?.difficulty;

const COMPOUND_ROLES: Role[] = ['chest_press', 'chest_second', 'shoulder_press', 'vertical_pull', 'row', 'quads', 'hinge', 'single_leg'];
const ONE_SIDE = new Set(['legs_leg_extension', 'legs_reverse_lunge', 'legs_step_up', 'legs_single_leg_deadlift', 'back_bent_over_row', 'abs_dumbbell_side_bend', 'arms_dumbbell_concentration_curl', 'arms_dumbbell_wrist_curl', 'legs_side_lunge', 'legs_walking_lunge', 'legs_dumbbell_single_leg_calf_raise', 'abs_side_plank']);

type Template = { title: string; altTitle: string; muscles: MuscleGroup[]; roles: Role[] };

const T: Record<string, Template> = {
  fullA: { title: 'Full Body A', altTitle: 'Full Body C', muscles: ['legs', 'chest', 'back', 'shoulders'], roles: ['quads', 'chest_press', 'vertical_pull', 'hinge', 'shoulder_press', 'core'] },
  fullB: { title: 'Full Body B', altTitle: 'Full Body D', muscles: ['legs', 'back', 'chest', 'arms'], roles: ['single_leg', 'row', 'chest_second', 'glutes', 'shoulder_side', 'biceps', 'triceps', 'plank'] },
  upper: { title: 'Upper Body', altTitle: 'Upper Body B', muscles: ['chest', 'back', 'shoulders', 'arms'], roles: ['chest_press', 'row', 'shoulder_press', 'vertical_pull', 'chest_second', 'biceps', 'triceps'] },
  lower: { title: 'Lower Body & Core', altTitle: 'Lower Body & Core B', muscles: ['legs', 'abs'], roles: ['quads', 'hinge', 'single_leg', 'glutes', 'calves', 'core'] },
  push: { title: 'Push (Chest, Shoulders, Triceps)', altTitle: 'Push B (Chest, Shoulders, Triceps)', muscles: ['chest', 'shoulders', 'arms'], roles: ['chest_press', 'shoulder_press', 'chest_second', 'shoulder_side', 'triceps', 'triceps2'] },
  pull: { title: 'Pull (Back, Biceps)', altTitle: 'Pull B (Back, Biceps)', muscles: ['back', 'arms', 'shoulders'], roles: ['vertical_pull', 'row', 'rear_delt', 'biceps', 'biceps2', 'core'] },
  legs: { title: 'Legs & Core', altTitle: 'Legs & Core B', muscles: ['legs', 'abs'], roles: ['quads', 'hinge', 'single_leg', 'glutes', 'calves', 'plank'] },
};

/** Index 0 = Sunday. Each entry is [template, variant]; variant 1 picks different exercises where it can. */
const WEEKS: Record<number, ([string, number] | null)[]> = {
  2: [null, ['fullA', 0], null, null, ['fullB', 0], null, null],
  3: [null, ['fullA', 0], null, ['fullB', 0], null, ['fullA', 1], null],
  4: [null, ['upper', 0], ['lower', 0], null, ['upper', 1], ['lower', 1], null],
  5: [null, ['push', 0], ['pull', 0], ['legs', 0], ['upper', 1], ['lower', 1], null],
  6: [null, ['push', 0], ['pull', 0], ['legs', 0], ['push', 1], ['pull', 1], ['legs', 1]],
};

export const SPLIT_NAMES: Record<number, string> = {
  2: 'Full Body · 2 days',
  3: 'Full Body · 3 days',
  4: 'Upper / Lower · 4 days',
  5: 'Push / Pull / Legs + Upper / Lower · 5 days',
  6: 'Push / Pull / Legs · 6 days',
};

export function recommendedDays(experience: Difficulty): number {
  return experience === 'beginner' ? 3 : experience === 'advanced' ? 5 : 4;
}

function prescriptionFor(ex: Exercise, role: Role, goal: WeightGoal, experience: Difficulty): string {
  const side = ONE_SIDE.has(ex.id) ? ' each side' : '';
  if (role === 'plank' || ex.id === 'abs_plank_hold' || ex.id === 'abs_side_plank') return (goal === 'weight_loss' ? '3 × 45–60 s' : '3 × 30–60 s') + side;
  if (role === 'core') return `3 × 12–20${side}`;
  if (role === 'finisher') return goal === 'weight_loss' ? '4 rounds × 10 (30 s rest)' : '3 rounds × 8';
  const compound = COMPOUND_ROLES.includes(role);
  const loaded = ex.equipment !== 'bodyweight';
  const sets = experience === 'beginner' ? 3 : 4;
  if (goal === 'weight_loss') {
    if (compound) return loaded ? `3 × 10–12${side}` : `3 × 12–20${side}`;
    return `3 × 12–15${side}`;
  }
  if (goal === 'maintenance') {
    if (compound) return loaded ? `3 × 5–8${side}` : `3 × 10–15${side}`;
    return `3 × 10–12${side}`;
  }
  // Muscle gain (bulk or recomp).
  if (compound) return loaded ? `${sets} × 6–10${side}` : `${sets} × 8–15${side} (near failure)`;
  return `3 × 10–15${side}`;
}

export type PlannedExercise = { id: string; name: string; prescription: string; muscleGroup: MuscleGroup };
export type PlannedDay = { title: string; muscles: MuscleGroup[]; exercises: PlannedExercise[] };
export type WeeklyPlan = { name: string; days: (PlannedDay | null)[]; notes: string[] };

type FocusContext = {
  focus: FocusArea[];
  /** How often each exercise has been used this week, so focus slots rotate through the whole pool. */
  usage: Map<string, number>;
  maxMinutes?: number;
  dayNumber: number;
  /** Heaviest dumbbell the person owns (per hand), when known. */
  dumbbellMaxKg?: number;
};

const bumpSets = (prescription: string) => prescription.replace(/^(\d+)/, n => String(Math.max(Number(n), Math.min(4, Number(n) + 1))));
const dropSet = (prescription: string) => prescription.replace(/^(\d+)/, n => String(Math.max(3, Number(n) - 1)));

function buildDay(template: Template, variant: number, gear: GearId[], goal: WeightGoal, experience: Difficulty, ctx?: FocusContext): PlannedDay {
  const used = new Set<string>();
  type Slot = { role: Role | 'focus'; area?: FocusArea; focus: boolean };
  const baseRoles: Role[] = goal === 'weight_loss' ? [...template.roles, 'finisher'] : template.roles;
  const slots: Slot[] = baseRoles.map(role => ({ role, area: ROLE_AREA[role], focus: !!ctx && !!ROLE_AREA[role] && ctx.focus.includes(ROLE_AREA[role]!) }));

  // Focus areas get extra work: two slots on days that train that group, one on other days
  // (rotating, at most two extra areas on days for other muscles).
  if (ctx?.focus.length) {
    const offDay: FocusArea[] = [];
    ctx.focus.forEach(area => {
      const covered = template.muscles.includes(AREA_GROUP[area]);
      const have = slots.filter(sl => sl.area === area).length;
      const want = covered ? 2 : 1;
      if (covered) {
        for (let i = have; i < want; i++) slots.push({ role: 'focus', area, focus: true });
      } else if (have < want) {
        offDay.push(area);
      }
    });
    const rotated = offDay.map((_, i) => offDay[(i + ctx.dayNumber) % offDay.length]).slice(0, 2);
    rotated.forEach(area => slots.push({ role: 'focus', area, focus: true }));
  }

  type Pick = { id: string; ex: Exercise; slot: Slot; prescription: string };
  const picks: Pick[] = [];
  slots.forEach(slot => {
    const pool = slot.role === 'focus' ? FOCUS_POOLS[slot.area!] : slot.focus ? [...new Set([...CANDIDATES[slot.role as Role], ...FOCUS_POOLS[slot.area!]])] : CANDIDATES[slot.role as Role];
    let options = pool.filter(id => !used.has(id) && canDoExercise(id, gear));
    // Beginner-only regressions are skipped for experienced lifters when there is anything else.
    if (experience !== 'beginner' && options.some(id => !EASY.has(id))) options = options.filter(id => !EASY.has(id));
    // Beginners get beginner-level bodyweight moves when there is one; harder ones only as a last resort.
    if (experience === 'beginner') {
      const gentle = options.filter(id => isLoaded(id) || difficultyOf(id) === 'beginner');
      if (gentle.length) options = gentle;
    }
    if (!options.length) return;
    let id: string;
    if (slot.focus && ctx) {
      // Focus slots take the exercise used least so far this week, so every one of them gets used.
      const loadedFirst = options.some(isLoaded) ? options.filter(isLoaded).concat(options.filter(o => !isLoaded(o))) : options;
      id = [...loadedFirst].sort((x, y) => (ctx.usage.get(x) || 0) - (ctx.usage.get(y) || 0))[0];
    } else {
      // B days swap in a different exercise only of the same kind (loaded vs bodyweight), never a weaker one.
      const sameTier = options.filter(o => isLoaded(o) === isLoaded(options[0]));
      id = variant > 0 && sameTier.length > 1 ? sameTier[Math.min(variant, sameTier.length - 1)] : options[0];
    }
    const ex = EXERCISES_DATABASE.find(e => e.id === id);
    if (!ex) return;
    used.add(id);
    const role: Role = slot.role === 'focus' ? (COMPOUND_ROLES.find(r => ROLE_AREA[r] === slot.area && CANDIDATES[r].includes(id)) || 'biceps') : slot.role;
    let prescription = prescriptionFor(ex, role, goal, experience);
    if (slot.focus && !/s$|rounds/.test(prescription)) prescription = bumpSets(prescription);
    // Light dumbbells: swap the rep range for one that still builds muscle with that weight.
    const light = ctx?.dumbbellMaxKg ? lightLoadReps(id, ctx.dumbbellMaxKg) : null;
    if (light && !/rounds/.test(prescription)) {
      const side = prescription.includes('each side') ? ' each side' : '';
      prescription = `${prescription.match(/^\d+/)?.[0] || '3'} × ${light.reps}${side} · slow`;
    }
    picks.push({ id, ex, slot, prescription });
  });

  // Fit the time limit. Order of cuts: optional non-focus exercises, then extra focus exercises
  // (keeping one per focus area), then sets (never below 3), then whatever is last.
  if (ctx?.maxMinutes) {
    const limit = ctx.maxMinutes;
    const minutes = () => WARM_UP_MINUTES + picks.reduce((sum, p) => sum + estimateExerciseMinutes(p.id, p.prescription), 0);
    // The day's first two template exercises are its main lifts.
    const main = new Set(picks.filter(p => p.slot.role !== 'focus').slice(0, 2));
    const removeWhere = (match: (p: Pick) => boolean, rank: (p: Pick) => number) => {
      while (minutes() > limit && picks.length > 3) {
        const options = picks.filter(match);
        if (!options.length) return;
        const victim = options.reduce((min, p) => (rank(p) <= rank(min) ? p : min));
        picks.splice(picks.indexOf(victim), 1);
      }
    };
    const rank = (p: Pick) => (COMPOUND_ROLES.includes(p.slot.role as Role) ? 10 : 0) - (p.slot.role === 'finisher' || p.slot.role === 'calves' ? 5 : 0);
    removeWhere(p => !p.slot.focus && !main.has(p), rank);
    removeWhere(p => p.slot.role === 'focus' && picks.filter(q => q.slot.area === p.slot.area).length > 1, p => -picks.indexOf(p));
    for (const p of [...picks].reverse()) {
      if (minutes() <= limit) break;
      p.prescription = dropSet(p.prescription);
    }
    removeWhere(p => !p.slot.focus, rank);
    // Last resort: take from the muscle with the most exercises, keeping each focus area's only one.
    while (minutes() > limit && picks.length > 3) {
      const areaCount = (p: Pick) => picks.filter(q => (q.slot.area || q.id) === (p.slot.area || p.id)).length;
      const removable = picks.filter(p => !p.slot.focus || areaCount(p) > 1);
      if (!removable.length) break;
      const victim = removable.reduce((max, p) => (areaCount(p) > areaCount(max) || (areaCount(p) === areaCount(max) && picks.indexOf(p) > picks.indexOf(max)) ? p : max));
      picks.splice(picks.indexOf(victim), 1);
    }
  }

  picks.forEach(p => ctx?.usage.set(p.id, (ctx.usage.get(p.id) || 0) + 1));
  const exercises = picks.map(p => ({ id: p.id, name: p.ex.name, muscleGroup: p.ex.muscleGroup, prescription: p.prescription }));
  const title = variant > 0 ? template.altTitle : template.title;
  const muscles = [...new Set([...template.muscles, ...picks.filter(p => p.slot.role === 'focus').map(p => p.ex.muscleGroup)])];
  return { title, muscles, exercises };
}

/** Monday-first order, so a week reads Mon → Sun (dayIndex 0 = Sunday). */
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

/** The usual training days for a number of days a week (Mon/Wed/Fri for 3, and so on). */
export function defaultTrainingDays(count: number): number[] {
  const days = Math.min(6, Math.max(2, Math.round(count)));
  return WEEKS[days].map((slot, dayIndex) => (slot ? dayIndex : -1)).filter(i => i >= 0);
}

/**
 * `trainingDays` (dayIndex values, 0 = Sunday) are the days the person chose to train; every
 * other day is a rest day. Without it, the usual days for `days` a week are used.
 */
export function buildWeeklyPlan(opts: {
  gear: GearId[];
  days: number;
  goal: WeightGoal;
  experience: Difficulty;
  location?: TrainingLocation;
  trainingDays?: number[];
  /** Muscles to train more (extra exercises and sets, rotating through every exercise for them). */
  focus?: FocusArea[];
  /** Longest workout in minutes, warm-up included. */
  maxMinutes?: number;
  /** Dumbbell sizes the person owns (kg per hand). */
  dumbbellKg?: number[];
}): WeeklyPlan {
  const chosen = opts.trainingDays && opts.trainingDays.length >= 2 ? [...new Set(opts.trainingDays)] : null;
  const days = Math.min(6, Math.max(2, chosen ? chosen.length : Math.round(opts.days)));
  // The split's workouts in order (e.g. Upper, Lower, Upper B, Lower B), placed onto the chosen days.
  const sessions = WEEKS[days].filter((slot): slot is [string, number] => slot !== null);
  const trainingDays = (chosen || defaultTrainingDays(days))
    .slice(0, days)
    .sort((a, b) => WEEK_ORDER.indexOf(a) - WEEK_ORDER.indexOf(b));
  const layout: ([string, number] | null)[] = Array(7).fill(null);
  trainingDays.forEach((dayIndex, i) => {
    layout[dayIndex] = sessions[i];
  });
  const dumbbellMaxKg = opts.gear.includes('dumbbells') && opts.dumbbellKg?.length ? Math.max(...opts.dumbbellKg) : undefined;
  const ctx: FocusContext | undefined =
    opts.focus?.length || opts.maxMinutes || dumbbellMaxKg
      ? { focus: opts.focus || [], usage: new Map(), maxMinutes: opts.maxMinutes, dayNumber: 0, dumbbellMaxKg }
      : undefined;
  // Built in week order (Mon → Sun) so focus exercises rotate through the week as it is lived.
  const planDays: (PlannedDay | null)[] = Array(7).fill(null);
  WEEK_ORDER.forEach(dayIndex => {
    const slot = layout[dayIndex];
    if (!slot) return;
    if (ctx) ctx.dayNumber += 1;
    planDays[dayIndex] = buildDay(T[slot[0]], slot[1], opts.gear, opts.goal, opts.experience, ctx);
  });

  const notes: string[] = [];
  const loaded = opts.gear.some(g => g === 'dumbbells' || g === 'barbell' || g === 'kettlebell' || g === 'cable' || g === 'machines');
  notes.push(
    loaded
      ? 'Pick a weight you can lift for the bottom of the rep range with 1–2 reps left. When you hit the top of the range on every set, go heavier next time.'
      : 'No weights? Make it harder each week: add reps, slow the lowering to 3 seconds, or pause at the bottom. A backpack filled with books works as extra weight.'
  );
  if (!opts.gear.includes('pullup_bar')) {
    notes.push('A doorway pull-up bar is the single best cheap upgrade for home back training. Until then, the chair rows and towel rows cover your back.');
  }
  if (opts.goal === 'weight_loss') notes.push('On rest days, walk 30–45 minutes (8–10k steps). The finisher at the end of each workout burns extra calories.');
  if (opts.goal === 'weight_gain' || opts.goal === 'muscle_gain') notes.push('Muscle grows on rest days: eat your calorie and protein target every day, and sleep 7–9 hours.');
  if (dumbbellMaxKg && planDays.some(d => d?.exercises.some(e => e.prescription.includes('slow')))) {
    notes.shift(); // the light-weight advice below replaces the usual "go heavier" rule
    notes.unshift(
      `Your dumbbells (${dumbbellMaxKg} kg) are light for some moves, so those use 15–30 reps instead. Light weights still build muscle if each set ends close to failure: lower for 3 seconds, squeeze 1 second at the top, and go until the form starts to break on the last set.`
    );
    notes.push('Progress each week by adding reps, slowing down, or pausing longer. Once you can do 30 clean reps, it is time for heavier dumbbells (adjustable ones are the best buy).');
  }
  if (opts.focus?.length) {
    const names = opts.focus.map(f => FOCUS_OPTIONS.find(o => o.id === f)?.label || f).join(', ');
    notes.push(`Focus: ${names} get an extra set and show up on more days, rotating through every exercise you can do for them.`);
  }
  if (opts.maxMinutes) notes.push(`Each workout is built to fit about ${opts.maxMinutes} minutes, warm-up included. Keep rests to 60–90 s to stay on time.`);
  notes.push('Warm up 5 minutes before every session: brisk walk or jumping jacks, then one light set of the first exercise.');

  return { name: SPLIT_NAMES[days], days: planDays, notes };
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Turns a plan into the app's weekly split, keeping each exercise's target. */
export function planToSplit(plan: WeeklyPlan): WorkoutSplitDay[] {
  return plan.days.map((day, dayIndex) => ({
    dayIndex,
    dayName: DAY_NAMES[dayIndex],
    splitTitle: day ? day.title : 'Rest & Recovery',
    targetMuscles: day ? day.muscles : [],
    isRestDay: !day,
    exerciseIds: day ? day.exercises.map(e => e.id) : [],
    prescriptions: day ? Object.fromEntries(day.exercises.map(e => [e.id, e.prescription])) : undefined,
  }));
}

/** Gear to plan with when the person has not set it up yet: assume a gym, as before. */
export function gearForProfile(profile: { gear?: GearId[]; trainingLocation?: TrainingLocation }): GearId[] {
  if (profile.gear) return profile.gear;
  return profile.trainingLocation ? LOCATION_DEFAULT_GEAR[profile.trainingLocation] : ALL_GEAR;
}

export function describeSetup(profile: { gear?: GearId[]; trainingLocation?: TrainingLocation }): string {
  const place = profile.trainingLocation === 'home' ? 'Home' : profile.trainingLocation === 'gym' ? 'Gym' : 'My equipment';
  const gear = gearForProfile(profile);
  if (profile.trainingLocation === 'gym' && gear.length === ALL_GEAR.length) return 'Gym · full equipment';
  if (!gear.length) return `${place} · bodyweight only`;
  const names = gear.map(g => GEAR_OPTIONS.find(o => o.id === g)?.label || g);
  return `${place} · ${names.slice(0, 3).join(', ')}${names.length > 3 ? ` +${names.length - 3}` : ''}`;
}
