import { ActiveExerciseLog, MuscleGroup, UserProfile, WorkoutSession, WorkoutSet, DayCheck, Routine } from '../../types/fitness';
import { EXERCISES_DATABASE } from '../../data/exercisesData';
import { localDateISO, nextStreakDays } from '../../utils/date';
import { clockTime } from '../../utils/fastFormat';
import { defaultTarget, estimateMinutes, orderExercises, prescriptionOf } from '../../utils/routines';

import type { SyncedKey } from './helpers';

/** Routines and the daily "done" checkpoint of TitanFit. */
export type RoutineDeps = {
  routines: Routine[];
  setRoutines: (next: Routine[]) => void;
  checkins: DayCheck[];
  setCheckins: (next: DayCheck[]) => void;
  workoutHistory: WorkoutSession[];
  setWorkoutHistory: (next: WorkoutSession[]) => void;
  profile: UserProfile;
  setProfile: (next: UserProfile) => void;
  persist: (name: SyncedKey, value: unknown) => unknown;
  startWorkout: (title?: string, exerciseIds?: string[], targetMuscles?: MuscleGroup[], prescriptions?: Record<string, string>) => unknown;
  firstSetFor: (exerciseId: string) => WorkoutSet;
  volumeOf: (exercises: ActiveExerciseLog[]) => number;
};

export function createRoutineActions({ routines, setRoutines, checkins, setCheckins, workoutHistory, setWorkoutHistory, profile, setProfile, persist, startWorkout, firstSetFor, volumeOf }: RoutineDeps) {
  // ---- Routines and daily checkpoints ------------------------------------------------------
  /** Saves a new routine or changes one; exercises are put in training order. */
  const saveRoutine = (input: Omit<Routine, 'id' | 'createdAt'> & { id?: string }): Routine => {
    const ids = orderExercises([...new Set(input.exerciseIds)], EXERCISES_DATABASE);
    const targets = Object.fromEntries(
      ids.map(id => [id, input.targets[id] || defaultTarget(EXERCISES_DATABASE.find(e => e.id === id))]),
    );
    const existing = input.id ? routines.find(r => r.id === input.id) : undefined;
    const saved: Routine = {
      id: existing?.id || `routine_${Date.now()}`,
      createdAt: existing?.createdAt || localDateISO(),
      name: input.name.trim() || 'My routine',
      exerciseIds: ids,
      targets,
      days: [...new Set(input.days)].sort((a, b) => a - b),
    };
    const next = existing ? routines.map(r => (r.id === saved.id ? saved : r)) : [...routines, saved];
    setRoutines(next);
    persist('ROUTINES', next);
    return saved;
  };

  const deleteRoutine = (id: string) => {
    const next = routines.map(r => (r.id === id ? { ...r, deletedAt: localDateISO() } : r));
    setRoutines(next);
    persist('ROUTINES', next);
  };

  /** Starts a full workout from a routine: its targets, pre-filled from the last time. */
  const startRoutine = (id: string) => {
    const r = routines.find(x => x.id === id && !x.deletedAt);
    if (!r) return;
    startWorkout(r.name, r.exerciseIds, undefined, Object.fromEntries(r.exerciseIds.map(e => [e, prescriptionOf(r.targets[e] || { sets: 3, reps: 10 })])));
  };

  const saveCheckins = (next: DayCheck[]) => {
    const trimmed = next.slice(0, 400);
    setCheckins(trimmed);
    persist('CHECKINS', trimmed);
  };

  /** Ticks an exercise of a routine off (or back on) for today. */
  const toggleRoutineCheck = (routineId: string, exerciseId: string) => {
    const date = localDateISO();
    const id = `${date}|${routineId}`;
    const cur = checkins.find(c => c.id === id) || { id, date, routineId, done: [], completed: false };
    const done = cur.done.includes(exerciseId) ? cur.done.filter(x => x !== exerciseId) : [...cur.done, exerciseId];
    saveCheckins([{ ...cur, done }, ...checkins.filter(c => c.id !== id)]);
  };

  /**
   * Marks today's routine done without logging every set: the ticked exercises (all of them if
   * none are ticked) are saved as a finished workout at their targets, so the week, streak and
   * history count it.
   */
  const markRoutineDone = async (routineId: string): Promise<WorkoutSession | null> => {
    const r = routines.find(x => x.id === routineId && !x.deletedAt);
    if (!r) return null;
    const date = localDateISO();
    const sessionId = `check_${date}_${routineId}`;
    if (workoutHistory.some(w => w.id === sessionId)) return null;
    const checkId = `${date}|${routineId}`;
    const cur = checkins.find(c => c.id === checkId);
    const doneIds = cur?.done.length ? r.exerciseIds.filter(e => cur.done.includes(e)) : r.exerciseIds;
    const exercises: ActiveExerciseLog[] = doneIds.map(eid => {
      const ex = EXERCISES_DATABASE.find(e => e.id === eid);
      const first = firstSetFor(eid);
      const t = r.targets[eid] || defaultTarget(ex);
      return {
        exerciseId: eid,
        exerciseName: ex?.name || 'Exercise',
        muscleGroup: ex?.muscleGroup || 'arms',
        sets: Array.from({ length: t.sets }, (_, i) => ({ ...first, id: `${sessionId}_${eid}_${i + 1}`, setNumber: i + 1, reps: t.reps, isCompleted: true })),
      };
    });
    const durationMinutes = Math.max(10, estimateMinutes(doneIds, r.targets, EXERCISES_DATABASE));
    const bodyKg = profile.currentWeightKg || 70;
    const session: WorkoutSession = {
      id: sessionId,
      title: r.name,
      date,
      startTime: clockTime(),
      durationMinutes,
      exercises,
      totalVolumeKg: volumeOf(exercises),
      caloriesBurned: Math.round(5 * bodyKg * (durationMinutes / 60)),
      isCompleted: true,
      notes: 'Marked done from the routine checklist',
    };
    const nextHistory = [session, ...workoutHistory];
    setWorkoutHistory(nextHistory);
    const updatedProfile: UserProfile = { ...profile, streakDays: nextStreakDays(profile.lastWorkoutDate, profile.streakDays, date), lastWorkoutDate: date };
    setProfile(updatedProfile);
    saveCheckins([{ id: checkId, date, routineId, done: doneIds, completed: true }, ...checkins.filter(c => c.id !== checkId)]);
    await Promise.all([persist('WORKOUTS', nextHistory), persist('PROFILE', updatedProfile)]);
    return session;
  };

  /** Takes back "done" for today's routine (removes the workout it saved). */
  const undoRoutineDone = async (routineId: string) => {
    const date = localDateISO();
    const sessionId = `check_${date}_${routineId}`;
    const nextHistory = workoutHistory.filter(w => w.id !== sessionId);
    setWorkoutHistory(nextHistory);
    const checkId = `${date}|${routineId}`;
    saveCheckins(checkins.map(c => (c.id === checkId ? { ...c, completed: false } : c)));
    await persist('WORKOUTS', nextHistory);
  };

  return { saveRoutine, deleteRoutine, startRoutine, toggleRoutineCheck, markRoutineDone, undoRoutineDone };
}
