import { AIChatMessage, BodyMeasurement, FoodMealLog, UserProfile, WeightEntry, WorkoutSession, WorkoutSplitDay } from '../../types/fitness';
import { localDateISO } from '../../utils/date';
import { scopedStorageKey, TITANFIT_STORAGE_KEYS } from '../../services/dataOwner';
import { cmpStr } from '../../utils/fastFormat';


// A new account starts blank: the person enters their own details in onboarding.
export const DEFAULT_PROFILE: UserProfile = {
  id: 'user_local_default',
  name: '',
  email: '',
  gender: 'male',
  age: 0,
  heightCm: 0,
  startWeightKg: 0,
  currentWeightKg: 0,
  targetWeightKg: 0,
  fitnessGoal: 'maintenance',
  activityLevel: 'moderately_active',
  experience: 'beginner',
  unit: 'kg',
  targetCalories: 0,
  targetProteinGrams: 0,
  targetCarbsGrams: 0,
  targetFatsGrams: 0,
  dailyWaterTargetMl: 0,
  todayWaterMl: 0,
  waterLogDate: localDateISO(),
  streakDays: 0,
  restTimerSeconds: 90,
  onboarded: false,
};

export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
// No preset workouts: the week stays empty until the person builds a plan.
export const EMPTY_WEEK: WorkoutSplitDay[] = DAY_NAMES.map((dayName, dayIndex) => ({
  dayIndex,
  dayName,
  splitTitle: 'No plan yet',
  targetMuscles: [],
  isRestDay: false,
  exerciseIds: [],
}));

/** Records backed up to the signed-in account, so signing in again (on any phone) restores them. */
export const SYNCED_KEYS = ['PROFILE', 'SPLIT', 'WORKOUTS', 'WEIGHTS', 'MEASUREMENTS', 'MEALS', 'ROUTINES', 'CHECKINS'] as const;
export type SyncedKey = (typeof SYNCED_KEYS)[number];
export const cloudDocId = (name: SyncedKey) => `titanfit_${name.toLowerCase()}`;

// New users start with no history: earlier builds seeded sample records with these ids,
// which are stripped from saved data on load. Real entries use timestamped ids.
export const SAMPLE_RECORD_IDS = new Set(['w1', 'w2', 'w3', 'w4', 'w5', 'm1', 'sess_1', 'meal_def_1', 'meal_def_2']);
export const withoutSamples = <T extends { id: string }>(items: T[]) => items.filter(item => !SAMPLE_RECORD_IDS.has(item.id));

export const DEFAULT_WEIGHT_HISTORY: WeightEntry[] = [];

export const DEFAULT_MEASUREMENTS: BodyMeasurement[] = [];

export const DEFAULT_WORKOUT_HISTORY: WorkoutSession[] = [];

export const DEFAULT_AI_MESSAGES: AIChatMessage[] = [
  {
    id: 'msg_welcome',
    sender: 'assistant',
    text: "Welcome to TitanFit AI! I am your 24/7 sports science coach. Ask me anything about workout splits, exercise form, calorie surplus for weight gain, or fat loss cutting strategies.",
    timestamp: new Date().toISOString(),
  },
];

export const DEFAULT_TODAY_MEALS: FoodMealLog[] = [];


export const LIST_KEYS: SyncedKey[] = ['WORKOUTS', 'WEIGHTS', 'MEASUREMENTS', 'MEALS', 'ROUTINES', 'CHECKINS'];

/** Combines two copies of a history list by id (the newer copy wins a clash), in the app's usual order. */
export function mergeById<T extends { id: string; date?: string }>(older: T[], newer: T[], ascending: boolean): T[] {
  const byId = new Map<string, T>();
  [...older, ...newer].forEach(item => item?.id && byId.set(item.id, item));
  const sortKey = (item: T) => `${item.date || ''}|${item.id}`;
  const sorted = [...byId.values()].sort((a, b) => cmpStr(sortKey(a), sortKey(b)));
  return ascending ? sorted : sorted.reverse();
}

// A Firestore document holds at most 1 MB. Years of history could pass that, so the backup keeps
// the most recent entries; the phone always keeps everything.
export const CLOUD_JSON_LIMIT = 700_000;
export function fitForCloud(name: SyncedKey, json: string): string {
  if (json.length <= CLOUD_JSON_LIMIT || !LIST_KEYS.includes(name)) return json;
  let list: unknown[] = JSON.parse(json);
  while (list.length > 1 && JSON.stringify(list).length > CLOUD_JSON_LIMIT) {
    const keep = Math.ceil(list.length * 0.8);
    // Weigh-ins are stored oldest first; every other list is newest first.
    list = name === 'WEIGHTS' ? list.slice(list.length - keep) : list.slice(0, keep);
  }
  return JSON.stringify(list);
}



export type StorageKeys = { [K in keyof typeof TITANFIT_STORAGE_KEYS]: string };

export const keysFor = (owner: string | null) =>
  Object.fromEntries(
    Object.entries(TITANFIT_STORAGE_KEYS).map(([name, key]) => [name, scopedStorageKey(key, owner ?? 'signed-out')])
  ) as StorageKeys;
