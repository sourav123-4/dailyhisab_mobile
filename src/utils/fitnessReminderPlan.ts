import type { WorkoutSplitDay } from '../types/fitness';
import { localDateISO } from './date';
import { estimateWorkoutMinutes } from './workoutPlanner';

export type FitnessReminder = { id: string; title: string; body: string; at: number };

export const WORKOUT_HOUR = 8;
export const REST_DAY_HOUR = 9;
export const PROTEIN_HOUR = 20;
const PLAN_DAYS = 7;

/** Something to eat that closes a protein gap of about `grams`. */
export function proteinIdea(grams: number): string {
  if (grams <= 25) return 'A bowl of curd or 3 boiled eggs will close it.';
  if (grams <= 45) return 'A scoop of whey in milk, or 150 g paneer, will close it.';
  return 'Make dinner protein-heavy: 200 g chicken, fish or paneer with dal.';
}

/**
 * Phone notifications for TitanFit over the next week: the workout on each training day, a
 * recovery note on rest days, and tonight's protein nudge when today's protein is short.
 * Pure data, so it is unit-tested without a device; rebuilt whenever the plan or food changes.
 */
export function buildFitnessReminderPlan(input: {
  now: Date;
  weeklySplit: WorkoutSplitDay[];
  planStartDate?: string;
  /** Last day a workout was finished (YYYY-MM-DD). */
  lastWorkoutDate?: string;
  proteinTargetG: number;
  proteinTodayG: number;
  /** True when meals were logged in the last few days, so a protein gap is real, not just unlogged. */
  tracksFood: boolean;
}): FitnessReminder[] {
  const { now } = input;
  const out: FitnessReminder[] = [];
  const today = localDateISO(now);
  const hasPlan = input.weeklySplit.some(d => !d.isRestDay && d.exerciseIds.length > 0);

  if (hasPlan) {
    for (let i = 0; i < PLAN_DAYS; i += 1) {
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      const date = localDateISO(day);
      if (input.planStartDate && date < input.planStartDate) continue;
      const split = input.weeklySplit.find(d => d.dayIndex === day.getDay());
      if (!split) continue;
      const training = !split.isRestDay && split.exerciseIds.length > 0;
      const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), training ? WORKOUT_HOUR : REST_DAY_HOUR).getTime();
      if (at <= now.getTime()) continue;
      if (training) {
        if (date === today && input.lastWorkoutDate === today) continue;
        const minutes = estimateWorkoutMinutes(split.exerciseIds, split.prescriptions);
        out.push({
          id: `fit-workout-${date}`,
          title: `💪 ${split.splitTitle} today`,
          body: `${split.exerciseIds.length} exercises, about ${minutes} min. Tap to see today's targets.`,
          at,
        });
      } else {
        out.push({
          id: `fit-rest-${date}`,
          title: '😌 Rest day',
          body: `Muscles grow while you recover. Still aim for ${input.proteinTargetG} g protein today.`,
          at,
        });
      }
    }
  }

  const proteinAt = new Date(now.getFullYear(), now.getMonth(), now.getDate(), PROTEIN_HOUR).getTime();
  const short = Math.round(input.proteinTargetG - input.proteinTodayG);
  if (input.tracksFood && input.proteinTargetG > 0 && short >= input.proteinTargetG * 0.2 && proteinAt > now.getTime()) {
    out.push({
      id: `fit-protein-${today}`,
      title: `🍗 ${short} g protein to go today`,
      body: `${Math.round(input.proteinTodayG)} of ${input.proteinTargetG} g so far. ${proteinIdea(short)}`,
      at: proteinAt,
    });
  }
  return out.sort((a, b) => a.at - b.at);
}
