import type { UserProfile } from '../types/fitness';
import { shiftDateISO } from './date';

type WaterFields = Pick<UserProfile, 'todayWaterMl' | 'waterLogDate' | 'waterHistory'>;

/** Days of water history kept; older days are dropped when water is logged. */
export const WATER_HISTORY_DAYS = 60;

/** Water (ml) logged on a YYYY-MM-DD day. */
export function waterOn(profile: WaterFields, date: string): number {
  if (profile.waterLogDate === date) return profile.todayWaterMl || 0;
  return profile.waterHistory?.[date] || 0;
}

/**
 * Adds `amountMl` (negative removes, never below 0) to the water of `date`. Today's total stays in
 * todayWaterMl/waterLogDate as before; every day, today included, is also kept in waterHistory.
 */
export function addWater<T extends WaterFields>(profile: T, amountMl: number, date: string, today: string): T {
  const history: Record<string, number> = { ...(profile.waterHistory || {}) };
  // Keep the day the old today-only fields belong to before they move on to another day.
  if (profile.waterLogDate && profile.todayWaterMl) history[profile.waterLogDate] = profile.todayWaterMl;
  const nextMl = Math.max(0, waterOn(profile, date) + amountMl);
  if (nextMl) history[date] = nextMl;
  else delete history[date];
  const oldest = shiftDateISO(today, -WATER_HISTORY_DAYS);
  for (const day of Object.keys(history)) if (day < oldest) delete history[day];
  return {
    ...profile,
    waterHistory: history,
    todayWaterMl: history[today] || 0,
    waterLogDate: today,
  };
}
