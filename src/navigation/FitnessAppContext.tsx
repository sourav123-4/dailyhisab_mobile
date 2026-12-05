import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ActiveExerciseLog,
  AIChatMessage,
  BodyMeasurement,
  Exercise,
  FoodMealLog,
  MuscleGroup,
  UserProfile,
  WeightEntry,
  WorkoutSession,
  WorkoutSet,
  WorkoutSplitDay,
  DayCheck,
  Routine,
} from '../types/fitness';
import { EXERCISES_DATABASE } from '../data/exercisesData';
import { migrateRetiredExercises } from '../data/retiredExercises';
import { ACTIVE_ENV } from '../config/active-env';
import { AppThemeName } from '../theme/appTheme';
import { CoachContext, CoachReply, generateFitnessAdviceWithGemini } from '../services/geminiAiService';
import { localDateISO, nextStreakDays } from '../utils/date';
import { addWater } from '../utils/water';
import { copyMealsToDay } from '../utils/meals';
import { suggestNext } from '../utils/progression';
import { useTodayISO } from '../hooks/useTodayISO';
import { useHisabAction } from './HisabAppContext';
import { useStableCallbacks } from '../hooks/useStableCallbacks';
import { useAppMode } from './AppModeContext';
import { onFitnessReminderTapped, syncFitnessReminders } from '../services/fitnessReminders';
import { LOCAL_DATA_OWNER, scopedStorageKey, TITANFIT_STORAGE_KEYS } from '../services/dataOwner';
import { readFromCloud, saveToCloud } from '../services/sync';
import { clockTime, cmpStr } from '../utils/fastFormat';
import { defaultTarget, estimateMinutes, orderExercises, prescriptionOf } from '../utils/routines';

interface FitnessContextType {
  profile: UserProfile;
  exercises: Exercise[];
  weeklySplit: WorkoutSplitDay[];
  workoutHistory: WorkoutSession[];
  weightHistory: WeightEntry[];
  bodyMeasurements: BodyMeasurement[];
  activeWorkout: WorkoutSession | null;
  aiChatHistory: AIChatMessage[];
  themeName: AppThemeName;
  isOnline: boolean;
  isLoading: boolean;
  /** False while a signed-in account's cloud backup is still being checked (so onboarding waits for it). */
  cloudChecked: boolean;
  /** True when there is any logged history (workouts, weigh-ins, meals, measurements). */
  hasHistory: boolean;
  /** Set when onboarding finishes so Today opens the plan builder once. */
  planSetupRequested: boolean;
  isAuthenticated: boolean;
  activeRestTimer: number | null;
  meals: FoodMealLog[];
  mealsToday: FoodMealLog[];
  totalConsumedCalories: number;
  totalConsumedProtein: number;
  totalConsumedCarbs: number;
  totalConsumedFats: number;

  // Actions
  setThemeName: (theme: AppThemeName) => void;
  updateProfile: (updates: Partial<UserProfile>) => Promise<void>;
  startWorkout: (title?: string, exerciseIds?: string[], targetMuscles?: MuscleGroup[], prescriptions?: Record<string, string>) => void;
  addExerciseToActiveWorkout: (exerciseId: string) => void;
  logSetToActiveWorkout: (exerciseId: string, setData: Partial<WorkoutSet>) => void;
  deleteSetFromActiveWorkout: (exerciseId: string, setId: string) => void;
  finishActiveWorkout: () => Promise<WorkoutSession | null>;
  cancelActiveWorkout: () => void;
  logWeight: (weightKg: number, notes?: string) => Promise<void>;
  /** TitanFit records on this phone not yet in the cloud backup. */
  pendingBackup: number;
  /** The person's own routines (deleted ones left out), oldest first. */
  routines: Routine[];
  /** Daily checkpoints for routines. */
  checkins: DayCheck[];
  saveRoutine: (input: Omit<Routine, 'id' | 'createdAt'> & { id?: string }) => Routine;
  deleteRoutine: (id: string) => void;
  startRoutine: (id: string) => void;
  toggleRoutineCheck: (routineId: string, exerciseId: string) => void;
  markRoutineDone: (routineId: string) => Promise<WorkoutSession | null>;
  undoRoutineDone: (routineId: string) => Promise<void>;
  /** Tries to back up waiting records now. */
  backUpFitnessNow: () => void;
  updateWeight: (id: string, weightKg: number, notes?: string) => Promise<void>;
  deleteWeight: (id: string) => Promise<void>;
  logMeasurement: (data: Omit<BodyMeasurement, 'id' | 'date'>) => Promise<void>;
  /** Adds water to today, or to `date` (YYYY-MM-DD) for an earlier day. A negative amount removes. */
  logWater: (amountMl: number, date?: string) => Promise<void>;
  logMeal: (meal: Omit<FoodMealLog, 'id' | 'date'> & { date?: string }) => Promise<void>;
  /** Logs copies of earlier meals on `date` (YYYY-MM-DD) in one go. */
  copyMealsTo: (source: FoodMealLog[], date: string) => Promise<void>;
  updateMeal: (mealId: string, changes: Partial<Omit<FoodMealLog, 'id'>>) => Promise<void>;
  deleteMeal: (mealId: string) => Promise<void>;
  updateSplitDay: (dayIndex: number, updatedDay: Partial<WorkoutSplitDay>) => Promise<void>;
  replaceWeeklySplit: (split: WorkoutSplitDay[]) => Promise<void>;
  /** Asks the coach. With `retry`, re-asks the last question in place of a failed answer. */
  sendAICoachQuery: (prompt: string, options?: { retry?: boolean }) => Promise<CoachReply>;
  /** Starts a fresh coach conversation. */
  clearAIChat: () => Promise<void>;
  triggerRestTimer: (seconds?: number) => void;
  clearRestTimer: () => void;
  claimDailyStreak: () => Promise<number>;
  loginGuest: () => Promise<void>;
  logout: () => Promise<void>;
  /** Erases every TitanFit record for this account (phone and cloud backup) and returns to onboarding. */
  resetFitnessData: () => Promise<void>;
  setPlanSetupRequested: (requested: boolean) => void;
}

// A new account starts blank: the person enters their own details in onboarding.
const DEFAULT_PROFILE: UserProfile = {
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

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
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
const SYNCED_KEYS = ['PROFILE', 'SPLIT', 'WORKOUTS', 'WEIGHTS', 'MEASUREMENTS', 'MEALS', 'ROUTINES', 'CHECKINS'] as const;
type SyncedKey = (typeof SYNCED_KEYS)[number];
const cloudDocId = (name: SyncedKey) => `titanfit_${name.toLowerCase()}`;

// New users start with no history: earlier builds seeded sample records with these ids,
// which are stripped from saved data on load. Real entries use timestamped ids.
const SAMPLE_RECORD_IDS = new Set(['w1', 'w2', 'w3', 'w4', 'w5', 'm1', 'sess_1', 'meal_def_1', 'meal_def_2']);
const withoutSamples = <T extends { id: string }>(items: T[]) => items.filter(item => !SAMPLE_RECORD_IDS.has(item.id));

const DEFAULT_WEIGHT_HISTORY: WeightEntry[] = [];

const DEFAULT_MEASUREMENTS: BodyMeasurement[] = [];

const DEFAULT_WORKOUT_HISTORY: WorkoutSession[] = [];

const DEFAULT_AI_MESSAGES: AIChatMessage[] = [
  {
    id: 'msg_welcome',
    sender: 'assistant',
    text: "Welcome to TitanFit AI! I am your 24/7 sports science coach. Ask me anything about workout splits, exercise form, calorie surplus for weight gain, or fat loss cutting strategies.",
    timestamp: new Date().toISOString(),
  },
];

const DEFAULT_TODAY_MEALS: FoodMealLog[] = [];


const LIST_KEYS: SyncedKey[] = ['WORKOUTS', 'WEIGHTS', 'MEASUREMENTS', 'MEALS', 'ROUTINES', 'CHECKINS'];

/** Combines two copies of a history list by id (the newer copy wins a clash), in the app's usual order. */
function mergeById<T extends { id: string; date?: string }>(older: T[], newer: T[], ascending: boolean): T[] {
  const byId = new Map<string, T>();
  [...older, ...newer].forEach(item => item?.id && byId.set(item.id, item));
  const sortKey = (item: T) => `${item.date || ''}|${item.id}`;
  const sorted = [...byId.values()].sort((a, b) => cmpStr(sortKey(a), sortKey(b)));
  return ascending ? sorted : sorted.reverse();
}

// A Firestore document holds at most 1 MB. Years of history could pass that, so the backup keeps
// the most recent entries; the phone always keeps everything.
const CLOUD_JSON_LIMIT = 700_000;
function fitForCloud(name: SyncedKey, json: string): string {
  if (json.length <= CLOUD_JSON_LIMIT || !LIST_KEYS.includes(name)) return json;
  let list: unknown[] = JSON.parse(json);
  while (list.length > 1 && JSON.stringify(list).length > CLOUD_JSON_LIMIT) {
    const keep = Math.ceil(list.length * 0.8);
    // Weigh-ins are stored oldest first; every other list is newest first.
    list = name === 'WEIGHTS' ? list.slice(list.length - keep) : list.slice(0, keep);
  }
  return JSON.stringify(list);
}

const FitnessContext = createContext<FitnessContextType | undefined>(undefined);


type StorageKeys = { [K in keyof typeof TITANFIT_STORAGE_KEYS]: string };

const keysFor = (owner: string | null) =>
  Object.fromEntries(
    Object.entries(TITANFIT_STORAGE_KEYS).map(([name, key]) => [name, scopedStorageKey(key, owner ?? 'signed-out')])
  ) as StorageKeys;

/**
 * `owner` is the account whose fitness data is shown (see dataOwner.ts); `ready` turns true once
 * Daily Hisab has finished moving older shared data to its owner.
 */
export const FitnessAppProvider = React.memo(function FitnessAppProvider({
  owner,
  ready,
  cloudReady = false,
  children,
}: {
  owner: string | null;
  ready: boolean;
  /** The signed-in account is confirmed and online, so its cloud backup can be read and written. */
  cloudReady?: boolean;
  children: React.ReactNode;
}) {
  const STORAGE_KEYS = useMemo(() => keysFor(owner), [owner]);
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [weeklySplit, setWeeklySplit] = useState<WorkoutSplitDay[]>(EMPTY_WEEK);
  const [workoutHistory, setWorkoutHistory] = useState<WorkoutSession[]>(DEFAULT_WORKOUT_HISTORY);
  const [weightHistory, setWeightHistory] = useState<WeightEntry[]>(DEFAULT_WEIGHT_HISTORY);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [checkins, setCheckins] = useState<DayCheck[]>([]);
  const [bodyMeasurements, setBodyMeasurements] = useState<BodyMeasurement[]>(DEFAULT_MEASUREMENTS);
  const [activeWorkout, setActiveWorkout] = useState<WorkoutSession | null>(null);
  const todayISO = useTodayISO();
  const showToast = useHisabAction('showToast');
  const [aiChatHistory, setAiChatHistory] = useState<AIChatMessage[]>(DEFAULT_AI_MESSAGES);
  const [meals, setMeals] = useState<FoodMealLog[]>(DEFAULT_TODAY_MEALS);
  const [themeName, setThemeNameState] = useState<AppThemeName>('cyber');
  const [isOnline, setIsOnline] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(true);
  const [activeRestTimer, setActiveRestTimer] = useState<number | null>(null);
  const [cloudPulled, setCloudPulled] = useState(false);
  const [planSetupRequested, setPlanSetupRequested] = useState(false);

  // When each synced key was last saved here, and which keys still need uploading.
  const metaRef = useRef<Partial<Record<SyncedKey | 'EPOCH', number>>>({});
  const dirtyRef = useRef(new Map<SyncedKey, string>());
  const cloudReadyRef = useRef(false);
  const pushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Which records still wait for the cloud: kept on the phone so the count (and the upload) survive
  // closing the app; shown as a "not backed up yet" warning.
  const [pendingBackup, setPendingBackup] = useState(0);
  const pendingKeyRef = useRef('');
  pendingKeyRef.current = `@titanfit_pending:${owner ?? 'signed-out'}`;
  const notePending = useCallback(() => {
    setPendingBackup(dirtyRef.current.size);
    AsyncStorage.setItem(pendingKeyRef.current, JSON.stringify(Array.from(dirtyRef.current.keys()))).catch(() => undefined);
  }, []);

  const pushDirty = useCallback(async () => {
    if (!cloudReadyRef.current) return;
    for (const [name, json] of [...dirtyRef.current]) {
      const saved = await saveToCloud('settings', cloudDocId(name), {
        id: cloudDocId(name),
        json: fitForCloud(name, json),
        savedAt: metaRef.current[name] || Date.now(),
        // Bumped by "Reset TitanFit data"; a higher epoch replaces everything from a lower one.
        epoch: metaRef.current.EPOCH || 0,
      }).catch(err => {
        console.warn('TitanFit cloud backup failed:', name, err?.code || err?.message || err);
        return false;
      });
      // Only clear it if nothing newer was queued while this upload ran.
      if (saved && dirtyRef.current.get(name) === json) dirtyRef.current.delete(name);
    }
    notePending();
    // Anything that could not be uploaded (offline, quota) is retried shortly.
    if (dirtyRef.current.size > 0) {
      if (pushTimerRef.current) clearTimeout(pushTimerRef.current);
      pushTimerRef.current = setTimeout(() => {
        pushDirtyRef.current();
      }, 30000);
    }
  }, [notePending]);
  const pushDirtyRef = useRef(pushDirty);
  pushDirtyRef.current = pushDirty;

  const schedulePush = useCallback(() => {
    if (pushTimerRef.current) clearTimeout(pushTimerRef.current);
    pushTimerRef.current = setTimeout(() => {
      pushDirty();
    }, 1500);
  }, [pushDirty]);

  /** Saves a record on the phone, stamps when, and queues it for the cloud backup. */
  const persist = (name: SyncedKey, value: unknown) => {
    const json = JSON.stringify(value);
    metaRef.current = { ...metaRef.current, [name]: Date.now() };
    dirtyRef.current.set(name, json);
    notePending();
    schedulePush();
    return Promise.all([
      AsyncStorage.setItem(STORAGE_KEYS[name], json),
      AsyncStorage.setItem(STORAGE_KEYS.META, JSON.stringify(metaRef.current)),
    ]).catch(() => undefined);
  };

  // Load the owner's saved data, starting from a clean slate whenever the account changes.
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    setIsLoading(true);
    setCloudPulled(false);
    metaRef.current = {};
    dirtyRef.current.clear();
    setProfile(DEFAULT_PROFILE);
    setWeeklySplit(EMPTY_WEEK);
    setWorkoutHistory(DEFAULT_WORKOUT_HISTORY);
    setWeightHistory(DEFAULT_WEIGHT_HISTORY);
    setBodyMeasurements(DEFAULT_MEASUREMENTS);
    setActiveWorkout(null);
    setAiChatHistory(DEFAULT_AI_MESSAGES);
    setMeals(DEFAULT_TODAY_MEALS);
    setRoutines([]);
    setCheckins([]);
    loadLocalData(() => cancelled);
    return () => {
      cancelled = true;
    };
    // loadLocalData reads STORAGE_KEYS, which only changes with owner.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, owner]);

  const loadLocalData = async (isCancelled: () => boolean) => {
    try {
      const [
        savedProf,
        savedSplit,
        savedWorkouts,
        savedWeights,
        savedMeas,
        savedActive,
        savedChat,
        savedTheme,
        savedMeals,
        savedMeta,
        savedRoutines,
        savedCheckins,
      ] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.PROFILE),
        AsyncStorage.getItem(STORAGE_KEYS.SPLIT),
        AsyncStorage.getItem(STORAGE_KEYS.WORKOUTS),
        AsyncStorage.getItem(STORAGE_KEYS.WEIGHTS),
        AsyncStorage.getItem(STORAGE_KEYS.MEASUREMENTS),
        AsyncStorage.getItem(STORAGE_KEYS.ACTIVE_WORKOUT),
        AsyncStorage.getItem(STORAGE_KEYS.AI_CHAT),
        AsyncStorage.getItem(STORAGE_KEYS.THEME),
        AsyncStorage.getItem(STORAGE_KEYS.MEALS),
        AsyncStorage.getItem(STORAGE_KEYS.META),
        AsyncStorage.getItem(STORAGE_KEYS.ROUTINES),
        AsyncStorage.getItem(STORAGE_KEYS.CHECKINS),
      ]);
      if (isCancelled()) return;
      if (savedMeta) metaRef.current = JSON.parse(savedMeta);

      if (savedProf) setProfile({ ...DEFAULT_PROFILE, ...JSON.parse(savedProf) });
      if (savedSplit) setWeeklySplit(migrateRetiredExercises(JSON.parse(savedSplit)));
      if (savedWorkouts) setWorkoutHistory(withoutSamples(JSON.parse(savedWorkouts)));
      if (savedWeights) setWeightHistory(withoutSamples(JSON.parse(savedWeights)));
      if (savedMeas) setBodyMeasurements(withoutSamples(JSON.parse(savedMeas)));
      if (savedActive) setActiveWorkout(JSON.parse(savedActive));
      if (savedChat) setAiChatHistory(JSON.parse(savedChat));
      if (savedTheme) setThemeNameState(savedTheme as AppThemeName);
      if (savedMeals) setMeals(withoutSamples(JSON.parse(savedMeals)));
      if (savedRoutines) setRoutines(JSON.parse(savedRoutines));
      if (savedCheckins) setCheckins(JSON.parse(savedCheckins));
      // Records saved here that had not reached the cloud before the app closed.
      const waiting: string[] = JSON.parse((await AsyncStorage.getItem(pendingKeyRef.current)) || '[]');
      for (const name of waiting) {
        if (!(SYNCED_KEYS as readonly string[]).includes(name)) continue;
        const json = await AsyncStorage.getItem(STORAGE_KEYS[name as SyncedKey]);
        if (json && !dirtyRef.current.has(name as SyncedKey)) dirtyRef.current.set(name as SyncedKey, json);
      }
      if (!isCancelled()) setPendingBackup(dirtyRef.current.size);
    } catch (err) {
      console.warn('Error loading TitanFit local data:', err);
    } finally {
      if (!isCancelled()) setIsLoading(false);
    }
  };

  /** Puts a saved record on screen (used for local load and for a newer cloud copy). */
  const applyRecord = (name: SyncedKey, value: any) => {
    if (name === 'PROFILE') setProfile({ ...DEFAULT_PROFILE, ...value });
    else if (name === 'SPLIT') setWeeklySplit(Array.isArray(value) && value.length ? migrateRetiredExercises(value) : EMPTY_WEEK);
    else if (name === 'WORKOUTS') setWorkoutHistory(withoutSamples(value || []));
    else if (name === 'WEIGHTS') setWeightHistory(withoutSamples(value || []));
    else if (name === 'MEASUREMENTS') setBodyMeasurements(withoutSamples(value || []));
    else if (name === 'ROUTINES') setRoutines(Array.isArray(value) ? value : []);
    else if (name === 'CHECKINS') setCheckins(Array.isArray(value) ? value : []);
    else setMeals(withoutSamples(value || []));
  };

  const defaultRecord = (name: SyncedKey) => (name === 'PROFILE' ? DEFAULT_PROFILE : name === 'SPLIT' ? EMPTY_WEEK : []);

  // Once the signed-in account is confirmed, reconcile this phone with its cloud backup:
  // a newer cloud copy is restored here, anything newer here is uploaded. History lists from two
  // phones are combined rather than one replacing the other.
  const [pullAttempt, setPullAttempt] = useState(0);
  useEffect(() => {
    cloudReadyRef.current = false;
    if (!ready || isLoading || !cloudReady || !owner || owner === LOCAL_DATA_OWNER) return;
    let cancelled = false;
    let retry: ReturnType<typeof setTimeout> | null = null;
    (async () => {
      const docs = await Promise.all(SYNCED_KEYS.map(name => readFromCloud('settings', cloudDocId(name))));
      if (cancelled) return;
      // Unreachable cloud: change nothing (never treat "offline" as "empty") and try again shortly.
      if (docs.some(doc => doc === undefined)) {
        retry = setTimeout(() => setPullAttempt(n => n + 1), 20000);
        return;
      }
      const cloudEpoch = Math.max(0, ...docs.map(doc => Number(doc?.epoch || 0)));
      const localEpoch = metaRef.current.EPOCH || 0;
      // Timestamps are written straight to metaRef so a save made during this check is never rolled back.
      const stamp = (key: SyncedKey | 'EPOCH', at: number) => {
        metaRef.current = { ...metaRef.current, [key]: at };
      };
      const writes: [string, string][] = [];

      for (let i = 0; i < SYNCED_KEYS.length; i++) {
        const name = SYNCED_KEYS[i];
        const doc = docs[i];
        const cloudAt = Number(doc?.savedAt || 0);
        const cloudJson = doc && typeof doc.json === 'string' && Number(doc.epoch || 0) === cloudEpoch ? doc.json : null;
        const localJson = dirtyRef.current.get(name) ?? (await AsyncStorage.getItem(STORAGE_KEYS[name]));
        if (cancelled) return;
        const localAt = metaRef.current[name] || 0;
        const adopt = (json: string, at: number) => {
          applyRecord(name, JSON.parse(json));
          writes.push([STORAGE_KEYS[name], json]);
          stamp(name, at);
          dirtyRef.current.delete(name);
        };
        const upload = (json: string) => {
          if (!metaRef.current[name]) stamp(name, Date.now());
          dirtyRef.current.set(name, json);
        };
        try {
          if (cloudEpoch > localEpoch) {
            // The data was reset on another phone: take the cloud's copy, or blank where it has none.
            adopt(cloudJson ?? JSON.stringify(defaultRecord(name)), cloudAt || Date.now());
          } else if (localEpoch > cloudEpoch) {
            // Reset here: this phone's copy replaces the cloud's.
            upload(localJson ?? JSON.stringify(defaultRecord(name)));
          } else if (cloudJson && !localJson) {
            adopt(cloudJson, cloudAt);
          } else if (localJson && !cloudJson) {
            upload(localJson);
          } else if (cloudJson && localJson && cloudAt !== localAt) {
            if (LIST_KEYS.includes(name)) {
              const cloudList = JSON.parse(cloudJson);
              const localList = JSON.parse(localJson);
              const [older, newer] = cloudAt > localAt ? [localList, cloudList] : [cloudList, localList];
              const merged = JSON.stringify(mergeById(older, newer, name === 'WEIGHTS'));
              adopt(merged, Date.now());
              if (merged !== cloudJson) dirtyRef.current.set(name, merged);
            } else if (cloudAt > localAt) {
              adopt(cloudJson, cloudAt);
            } else {
              upload(localJson);
            }
          }
        } catch {
          // A copy that cannot be read is skipped; the other one stays as it is.
        }
      }
      if (cloudEpoch > localEpoch) stamp('EPOCH', cloudEpoch);
      writes.push([STORAGE_KEYS.META, JSON.stringify(metaRef.current)]);
      await AsyncStorage.multiSet(writes).catch(() => undefined);
      if (cancelled) return;
      cloudReadyRef.current = true;
      setCloudPulled(true);
      notePending();
      pushDirty();
    })();
    return () => {
      cancelled = true;
      cloudReadyRef.current = false;
      if (retry) clearTimeout(retry);
    };
    // STORAGE_KEYS follows owner; applyRecord only calls state setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, isLoading, cloudReady, owner, pullAttempt]);

  // Onboarding waits for the backup check, but never for long when the network is slow or off.
  const expectsCloud = !!owner && owner !== LOCAL_DATA_OWNER;
  const [cloudWaitExpired, setCloudWaitExpired] = useState(false);
  useEffect(() => {
    setCloudWaitExpired(false);
    if (!expectsCloud || cloudPulled) return;
    const timer = setTimeout(() => setCloudWaitExpired(true), 7000);
    return () => clearTimeout(timer);
  }, [owner, expectsCloud, cloudPulled]);
  const cloudChecked = !expectsCloud || cloudPulled || cloudWaitExpired;

  const hasHistory = workoutHistory.length > 0 || weightHistory.length > 0 || meals.length > 0 || bodyMeasurements.length > 0;

  const resetFitnessData = async () => {
    // A new epoch makes this blank slate replace older copies on the cloud and on other phones.
    metaRef.current = { ...metaRef.current, EPOCH: Date.now() };
    setProfile(DEFAULT_PROFILE);
    setWeeklySplit(EMPTY_WEEK);
    setWorkoutHistory([]);
    setWeightHistory([]);
    setBodyMeasurements([]);
    setMeals([]);
    setRoutines([]);
    setCheckins([]);
    setActiveWorkout(null);
    setAiChatHistory(DEFAULT_AI_MESSAGES);
    await Promise.all([
      ...SYNCED_KEYS.map(name => persist(name, defaultRecord(name))),
      AsyncStorage.multiRemove([STORAGE_KEYS.ACTIVE_WORKOUT, STORAGE_KEYS.AI_CHAT]),
    ]);
  };

  const setThemeName = async (newTheme: AppThemeName) => {
    setThemeNameState(newTheme);
    await AsyncStorage.setItem(STORAGE_KEYS.THEME, newTheme);
  };

  const updateProfile = async (updates: Partial<UserProfile>) => {
    setProfile((prev) => {
      const next = { ...prev, ...updates };
      persist('PROFILE', next);
      return next;
    });
  };

  /** Last completed set of an exercise in saved history, for "Previous" and pre-filling. */
  const lastSetFor = (exerciseId: string): WorkoutSet | undefined => {
    for (const session of workoutHistory) {
      const log = session.exercises.find(e => e.exerciseId === exerciseId);
      const done = log?.sets.filter(s => s.isCompleted);
      if (done && done.length) return done[done.length - 1];
    }
    return undefined;
  };

  const firstSetFor = (exerciseId: string): WorkoutSet => {
    const ex = EXERCISES_DATABASE.find(e => e.id === exerciseId);
    const last = lastSetFor(exerciseId);
    // Bodyweight moves start at 0 kg (no extra load). Dumbbell moves start from a dumbbell the
    // person actually owns; other kit starts at 20 kg until a set is logged.
    const owned = [...(profile.dumbbellWeightsKg || [])].sort((a, b) => a - b);
    const ownedStart = owned.length ? owned[Math.floor((owned.length - 1) / 2)] : undefined;
    const startWeight =
      last?.weightKg ??
      (ex?.equipment === 'bodyweight' ? 0 : ex?.equipment === 'dumbbell' || ex?.equipment === 'kettlebell' ? ownedStart ?? 5 : 20);
    return {
      id: `set_${Date.now()}_${exerciseId}_1`,
      setNumber: 1,
      weightKg: startWeight,
      reps: last?.reps || ex?.defaultReps || 10,
      isCompleted: false,
      previousWeight: last?.weightKg,
      previousReps: last?.reps,
    };
  };

  /** All finished sets of an exercise in its most recent saved session. */
  const lastSessionSetsFor = (exerciseId: string): WorkoutSet[] => {
    // Newest day first; sessions synced from another phone may arrive in any order.
    const byDate = [...workoutHistory].sort((a, b) => cmpStr(b.date || '', a.date || ''));
    for (const session of byDate) {
      const done = session.exercises.find(e => e.exerciseId === exerciseId)?.sets.filter(s => s.isCompleted);
      if (done && done.length) return done;
    }
    return [];
  };

  /** Today's weight and reps for an exercise, moved on from the last session (double progression). */
  const progressionFor = (exerciseId: string, prescription?: string) => {
    const ex = EXERCISES_DATABASE.find(e => e.id === exerciseId);
    return suggestNext({
      lastSets: lastSessionSetsFor(exerciseId),
      prescription,
      defaultReps: ex?.defaultReps,
      equipment: ex?.equipment,
      ownedKg: profile.dumbbellWeightsKg,
    });
  };

  const volumeOf = (exercises: ActiveExerciseLog[]) =>
    exercises.reduce((sum, e) => sum + e.sets.reduce((s, set) => s + (set.isCompleted ? (set.weightKg || 0) * (set.reps || 0) : 0), 0), 0);

  const startWorkout = (
    title?: string,
    exerciseIds?: string[],
    targetMuscles?: MuscleGroup[],
    prescriptions?: Record<string, string>
  ) => {
    const todayStr = localDateISO();
    const initialExercises: ActiveExerciseLog[] = (exerciseIds || []).map((id) => {
      const ex = EXERCISES_DATABASE.find((e) => e.id === id);
      const first = firstSetFor(id);
      // A plan target like "4 × 6–10" starts with 4 sets ready to tick; reps default to the low end.
      const match = prescriptions?.[id]?.match(/^(\d+)\s*(?:×|rounds ×)\s*(\d+)/);
      const setCount = match ? Math.min(6, Math.max(1, Number(match[1]))) : 1;
      const next = progressionFor(id, prescriptions?.[id]);
      const reps = next?.reps || first.previousReps || (match ? Number(match[2]) : first.reps);
      const weightKg = next?.weightKg ?? first.weightKg;
      return {
        exerciseId: id,
        exerciseName: ex?.name || 'Custom Exercise',
        muscleGroup: ex?.muscleGroup || 'arms',
        sets: Array.from({ length: setCount }, (_, i) => ({ ...first, id: `${first.id}_${i + 1}`, setNumber: i + 1, reps, weightKg })),
        suggestion: next?.message,
      };
    });

    const newSession: WorkoutSession = {
      id: `session_${Date.now()}`,
      title: title || "Today's Workout Session",
      date: todayStr,
      startTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      durationMinutes: 0,
      exercises: initialExercises,
      totalVolumeKg: 0,
      caloriesBurned: 0,
      isCompleted: false,
    };

    setActiveWorkout(newSession);
    AsyncStorage.setItem(STORAGE_KEYS.ACTIVE_WORKOUT, JSON.stringify(newSession));
  };

  const addExerciseToActiveWorkout = (exerciseId: string) => {
    if (!activeWorkout) return;
    const ex = EXERCISES_DATABASE.find((e) => e.id === exerciseId);
    if (!ex) return;

    const next = progressionFor(ex.id);
    const first = firstSetFor(ex.id);
    const newExLog: ActiveExerciseLog = {
      exerciseId: ex.id,
      exerciseName: ex.name,
      muscleGroup: ex.muscleGroup,
      sets: [next ? { ...first, weightKg: next.weightKg, reps: next.reps } : first],
      suggestion: next?.message,
    };

    setActiveWorkout((prev) => {
      if (!prev) return null;
      const next = { ...prev, exercises: [...prev.exercises, newExLog] };
      AsyncStorage.setItem(STORAGE_KEYS.ACTIVE_WORKOUT, JSON.stringify(next));
      return next;
    });
  };

  const logSetToActiveWorkout = (exerciseId: string, setData: Partial<WorkoutSet>) => {
    if (!activeWorkout) return;

    setActiveWorkout((prev) => {
      if (!prev) return null;
      const updatedExercises = prev.exercises.map((ex) => {
        if (ex.exerciseId !== exerciseId) return ex;

        // If setId provided, update existing set
        if (setData.id) {
          const updatedSets = ex.sets.map((s) => (s.id === setData.id ? { ...s, ...setData } : s));
          return { ...ex, sets: updatedSets };
        } else {
          // Add new set
          // A new set copies the previous one and starts un-ticked: it only counts once done.
          const prevSet = ex.sets[ex.sets.length - 1];
          const newSet: WorkoutSet = {
            id: `set_${Date.now()}_${ex.sets.length + 1}`,
            setNumber: ex.sets.length + 1,
            weightKg: setData.weightKg ?? prevSet?.weightKg ?? 0,
            reps: setData.reps ?? prevSet?.reps ?? 10,
            isCompleted: setData.isCompleted ?? false,
          };
          return { ...ex, sets: [...ex.sets, newSet] };
        }
      });

      const next = { ...prev, exercises: updatedExercises, totalVolumeKg: volumeOf(updatedExercises) };
      AsyncStorage.setItem(STORAGE_KEYS.ACTIVE_WORKOUT, JSON.stringify(next));
      return next;
    });
  };

  const deleteSetFromActiveWorkout = (exerciseId: string, setId: string) => {
    if (!activeWorkout) return;

    setActiveWorkout((prev) => {
      if (!prev) return null;
      const updatedExercises = prev.exercises.map((ex) => {
        if (ex.exerciseId !== exerciseId) return ex;
        const filtered = ex.sets.filter((s) => s.id !== setId);
        // Renumber sets
        const renumbered = filtered.map((s, idx) => ({ ...s, setNumber: idx + 1 }));
        return { ...ex, sets: renumbered };
      });

      const next = { ...prev, exercises: updatedExercises, totalVolumeKg: volumeOf(updatedExercises) };
      AsyncStorage.setItem(STORAGE_KEYS.ACTIVE_WORKOUT, JSON.stringify(next));
      return next;
    });
  };

  const finishActiveWorkout = async (): Promise<WorkoutSession | null> => {
    if (!activeWorkout) return null;

    // Only sets ticked as done are saved; exercises with none are left out.
    const doneExercises = activeWorkout.exercises
      .map(e => ({ ...e, sets: e.sets.filter(set => set.isCompleted) }))
      .filter(e => e.sets.length > 0);
    if (doneExercises.length === 0) return null;

    const totalVol = volumeOf(doneExercises);
    const startedAt = parseInt(activeWorkout.id.split('_')[1] || '0', 10) || Date.now();
    const durationMinutes = Math.max(1, Math.round((Date.now() - startedAt) / 60000));
    // Strength training is about 5 METs: kcal = 5 x body weight (kg) x hours.
    const bodyKg = profile.currentWeightKg || 70;
    const caloriesBurned = Math.round(5 * bodyKg * (durationMinutes / 60));

    const finishedSession: WorkoutSession = {
      ...activeWorkout,
      exercises: doneExercises,
      endTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      durationMinutes,
      totalVolumeKg: totalVol,
      caloriesBurned,
      isCompleted: true,
    };

    const nextHistory = [finishedSession, ...workoutHistory];
    setWorkoutHistory(nextHistory);
    setActiveWorkout(null);

    // Update streak accurately
    const todayStr = localDateISO();
    const nextStreak = nextStreakDays(profile.lastWorkoutDate, profile.streakDays, todayStr);

    const updatedProfile: UserProfile = {
      ...profile,
      streakDays: nextStreak,
      lastWorkoutDate: todayStr,
    };
    setProfile(updatedProfile);

    await Promise.all([
      persist('WORKOUTS', nextHistory),
      AsyncStorage.removeItem(STORAGE_KEYS.ACTIVE_WORKOUT),
      persist('PROFILE', updatedProfile),
    ]);

    return finishedSession;
  };

  /**
   * A workout left open from an earlier day is closed when a new day starts: sets already ticked
   * are saved to that day's history, and an untouched one is dropped. Today then starts fresh
   * from today's plan instead of resuming yesterday's.
   */
  useEffect(() => {
    if (isLoading || !activeWorkout || !activeWorkout.date || activeWorkout.date >= todayISO) return;
    const stale = activeWorkout;
    const doneExercises = stale.exercises
      .map(e => ({ ...e, sets: e.sets.filter(set => set.isCompleted) }))
      .filter(e => e.sets.length > 0);
    setActiveWorkout(null);
    AsyncStorage.removeItem(STORAGE_KEYS.ACTIVE_WORKOUT).catch(() => undefined);
    if (!doneExercises.length) {
      showToast({ type: 'info', title: 'New day', message: `Yesterday's unfinished workout was cleared. Today's plan is ready.` });
      return;
    }
    const doneSets = doneExercises.reduce((n, e) => n + e.sets.length, 0);
    // The real end time is unknown, so estimate about 3 minutes per completed set.
    const durationMinutes = Math.min(120, Math.max(5, doneSets * 3));
    const saved: WorkoutSession = {
      ...stale,
      exercises: doneExercises,
      durationMinutes,
      totalVolumeKg: volumeOf(doneExercises),
      caloriesBurned: Math.round(5 * (profile.currentWeightKg || 70) * (durationMinutes / 60)),
      isCompleted: true,
    };
    setWorkoutHistory(prev => {
      const next = [saved, ...prev.filter(w => w.id !== saved.id)];
      persist('WORKOUTS', next);
      return next;
    });
    showToast({
      type: 'success',
      title: 'Saved your last workout',
      message: `${doneSets} ${doneSets === 1 ? 'set' : 'sets'} from ${saved.title} ${doneSets === 1 ? 'was' : 'were'} saved to ${saved.date}. Today's plan is ready.`,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, activeWorkout?.id, activeWorkout?.date, todayISO]);

  const claimDailyStreak = async (): Promise<number> => {
    const todayStr = localDateISO();
    const nextStreak = nextStreakDays(profile.lastWorkoutDate, profile.streakDays, todayStr);

    const updatedProfile: UserProfile = {
      ...profile,
      streakDays: nextStreak,
      lastWorkoutDate: todayStr,
    };
    setProfile(updatedProfile);
    await persist('PROFILE', updatedProfile);
    return nextStreak;
  };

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

  const cancelActiveWorkout = () => {
    setActiveWorkout(null);
    AsyncStorage.removeItem(STORAGE_KEYS.ACTIVE_WORKOUT);
  };

  const logWeight = async (weightKg: number, notes?: string) => {
    const newEntry: WeightEntry = {
      id: `w_${Date.now()}`,
      date: localDateISO(),
      weightKg,
      notes: notes || 'Daily weigh-in',
    };
    // Functional updates so a profile edit saved in the same tick is not overwritten.
    setWeightHistory((prev) => {
      const next = [...prev, newEntry];
      persist('WEIGHTS', next);
      return next;
    });
    setProfile((prev) => {
      const next = { ...prev, currentWeightKg: weightKg };
      persist('PROFILE', next);
      return next;
    });
  };

  /** Current weight follows the latest weigh-in, so editing or deleting it updates the profile too. */
  const saveWeights = (next: WeightEntry[]) => {
    persist('WEIGHTS', next);
    const latest = [...next].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).pop();
    if (latest) {
      setProfile((prev) => {
        if (prev.currentWeightKg === latest.weightKg) return prev;
        const p = { ...prev, currentWeightKg: latest.weightKg };
        persist('PROFILE', p);
        return p;
      });
    }
  };

  const updateWeight = async (id: string, weightKg: number, notes?: string) => {
    setWeightHistory((prev) => {
      const next = prev.map((e) => (e.id === id ? { ...e, weightKg, notes: notes ?? e.notes } : e));
      saveWeights(next);
      return next;
    });
  };

  const deleteWeight = async (id: string) => {
    setWeightHistory((prev) => {
      const next = prev.filter((e) => e.id !== id);
      saveWeights(next);
      return next;
    });
  };

  const logMeasurement = async (data: Omit<BodyMeasurement, 'id' | 'date'>) => {
    const newM: BodyMeasurement = {
      id: `m_${Date.now()}`,
      date: localDateISO(),
      ...data,
    };

    const nextList = [newM, ...bodyMeasurements];
    setBodyMeasurements(nextList);
    await persist('MEASUREMENTS', nextList);
  };

  const logWater = async (amountMl: number, date?: string) => {
    setProfile((prev) => {
      const today = localDateISO();
      const next = addWater(prev, amountMl, date && date < today ? date : today, today);
      persist('PROFILE', next);
      return next;
    });
  };

  // Memoized: a new array every render would invalidate the context value and re-render every screen.
  const mealsToday = useMemo(() => meals.filter((m) => m.date === todayISO), [meals, todayISO]);

  const totalConsumedCalories = mealsToday.reduce((sum, m) => sum + (m.calories || 0), 0);
  const totalConsumedProtein = mealsToday.reduce((sum, m) => sum + (m.protein || 0), 0);
  const totalConsumedCarbs = mealsToday.reduce((sum, m) => sum + (m.carbs || 0), 0);
  const totalConsumedFats = mealsToday.reduce((sum, m) => sum + (m.fats || 0), 0);

  // Phone reminders: training days, rest days and tonight's protein nudge. Rebuilt when the plan or
  // today's food changes; the service skips the work when the schedule comes out the same.
  const tracksFood = useMemo(() => {
    const since = localDateISO(new Date(Date.now() - 3 * 24 * 60 * 60 * 1000));
    return meals.some(m => m.date >= since);
  }, [meals]);
  const lastWorkoutDate = profile.lastWorkoutDate;
  useEffect(() => {
    if (isLoading || !profile.onboarded) return;
    syncFitnessReminders({
      weeklySplit,
      planStartDate: profile.planStartDate,
      lastWorkoutDate,
      proteinTargetG: profile.targetProteinGrams,
      proteinTodayG: totalConsumedProtein,
      tracksFood,
    });
  }, [isLoading, profile.onboarded, weeklySplit, profile.planStartDate, lastWorkoutDate, profile.targetProteinGrams, totalConsumedProtein, tracksFood, todayISO]);

  // Tapping a TitanFit notification opens TitanFit. A ref, since setAppMode is a new function each render.
  const { setAppMode } = useAppMode();
  const setAppModeRef = useRef(setAppMode);
  setAppModeRef.current = setAppMode;
  useEffect(() => onFitnessReminderTapped(() => setAppModeRef.current('fitness')), []);

  const logMeal = async (mealData: Omit<FoodMealLog, 'id' | 'date'> & { date?: string }) => {
    const today = localDateISO();
    const newMeal: FoodMealLog = {
      id: `meal_${Date.now()}`,
      date: mealData.date || today,
      ...mealData,
    };
    const nextList = [newMeal, ...meals];
    setMeals(nextList);
    await persist('MEALS', nextList);
  };

  const copyMealsTo = async (source: FoodMealLog[], date: string) => {
    if (!source.length) return;
    const nextList = [...copyMealsToDay(source, date), ...meals];
    setMeals(nextList);
    await persist('MEALS', nextList);
  };

  const updateMeal = async (mealId: string, changes: Partial<Omit<FoodMealLog, 'id'>>) => {
    const nextList = meals.map((m) => (m.id === mealId ? { ...m, ...changes } : m));
    setMeals(nextList);
    await persist('MEALS', nextList);
  };

  const deleteMeal = async (mealId: string) => {
    const nextList = meals.filter((m) => m.id !== mealId);
    setMeals(nextList);
    await persist('MEALS', nextList);
  };

  const replaceWeeklySplit = async (split: WorkoutSplitDay[]) => {
    setWeeklySplit(split);
    await persist('SPLIT', split);
    await updateProfile({ planStartDate: localDateISO() });
  };

  const updateSplitDay = async (dayIndex: number, updatedDay: Partial<WorkoutSplitDay>) => {
    const nextSplit = weeklySplit.map((d) => (d.dayIndex === dayIndex ? { ...d, ...updatedDay } : d));
    setWeeklySplit(nextSplit);
    await persist('SPLIT', nextSplit);
  };

  const triggerRestTimer = (seconds = 90) => {
    setActiveRestTimer(seconds);
  };

  const clearRestTimer = () => {
    setActiveRestTimer(null);
  };

  /** Today's plan, food and recent training, so the coach can answer with real numbers. */
  const buildCoachContext = (): CoachContext => {
    const todayPlan = weeklySplit.find((d) => d.dayIndex === new Date().getDay());
    const exerciseName = (id: string) => EXERCISES_DATABASE.find((e) => e.id === id)?.name || id;
    return {
      todayPlan: todayPlan
        ? {
            title: todayPlan.splitTitle,
            isRestDay: todayPlan.isRestDay,
            exercises: todayPlan.exerciseIds
              .slice(0, 10)
              .map((id) => `${exerciseName(id)}${todayPlan.prescriptions?.[id] ? ` ${todayPlan.prescriptions[id]}` : ''}`),
          }
        : undefined,
      nutritionToday: {
        calories: totalConsumedCalories,
        protein: totalConsumedProtein,
        carbs: totalConsumedCarbs,
        fats: totalConsumedFats,
        meals: mealsToday.slice(0, 8).map((m) => `${m.mealType}: ${m.name} (${m.calories} kcal, ${m.protein} g protein)`),
      },
      recentWorkouts: workoutHistory.slice(0, 5).map((w) => ({
        date: String(w.date).slice(0, 10),
        title: w.title,
        durationMinutes: w.durationMinutes,
        totalVolumeKg: w.totalVolumeKg,
      })),
      weightTrend: [...weightHistory]
        .sort((x, y) => cmpStr(String(y.date), String(x.date)))
        .slice(0, 6)
        .map((w) => ({ date: String(w.date).slice(0, 10), weightKg: w.weightKg })),
    };
  };

  const saveChat = (next: AIChatMessage[]) => {
    AsyncStorage.setItem(STORAGE_KEYS.AI_CHAT, JSON.stringify(next.slice(-60))).catch(() => undefined);
    return next;
  };

  const sendAICoachQuery = async (prompt: string, options: { retry?: boolean } = {}): Promise<CoachReply> => {
    // On retry the question is already in the chat; drop the failed answer that followed it.
    let history = aiChatHistory;
    if (options.retry && history[history.length - 1]?.kind === 'error') history = history.slice(0, -1);
    if (!options.retry) {
      history = [...history, { id: `user_${Date.now()}`, sender: 'user', text: prompt, timestamp: new Date().toISOString() }];
    }
    setAiChatHistory(saveChat(history));

    let reply: CoachReply;
    try {
      // The question is passed separately, so leave it out of the history sent with it.
      reply = await generateFitnessAdviceWithGemini(prompt, profile, history.slice(0, -1), buildCoachContext());
    } catch (err) {
      console.warn('TitanAI error:', err);
      reply = { kind: 'error', text: "Something went wrong while answering. Tap Try again." };
    }

    const aiMsg: AIChatMessage = {
      id: `ai_${Date.now()}`,
      sender: 'assistant',
      text: reply.text,
      kind: reply.kind,
      timestamp: new Date().toISOString(),
    };
    setAiChatHistory((prev) => saveChat([...prev.filter((m) => !(options.retry && m.kind === 'error')), aiMsg]));
    return reply;
  };

  const clearAIChat = async () => {
    setAiChatHistory(DEFAULT_AI_MESSAGES);
    await AsyncStorage.removeItem(STORAGE_KEYS.AI_CHAT).catch(() => undefined);
  };

  const loginGuest = async () => {
    setIsAuthenticated(true);
    await AsyncStorage.setItem(STORAGE_KEYS.AUTH, 'authenticated');
  };

  const logout = async () => {
    setIsAuthenticated(false);
    await AsyncStorage.removeItem(STORAGE_KEYS.AUTH);
  };

  const actions = useStableCallbacks({
    setThemeName,
    updateProfile,
    startWorkout,
    addExerciseToActiveWorkout,
    logSetToActiveWorkout,
    deleteSetFromActiveWorkout,
    finishActiveWorkout,
    cancelActiveWorkout,
    logWeight,
    saveRoutine,
    deleteRoutine,
    startRoutine,
    toggleRoutineCheck,
    markRoutineDone,
    undoRoutineDone,
    backUpFitnessNow: () => {
      if (cloudReadyRef.current) pushDirty();
      else setPullAttempt(n => n + 1);
    },
    updateWeight,
    deleteWeight,
    logMeasurement,
    logWater,
    logMeal,
    copyMealsTo,
    updateMeal,
    deleteMeal,
    updateSplitDay,
    replaceWeeklySplit,
    sendAICoachQuery,
    clearAIChat,
    triggerRestTimer,
    clearRestTimer,
    claimDailyStreak,
    loginGuest,
    logout,
    setPlanSetupRequested,
    resetFitnessData,
  });

  const visibleRoutines = useMemo(
    () => routines.filter(r => !r.deletedAt).sort((a, b) => cmpStr(a.createdAt + a.id, b.createdAt + b.id)),
    [routines],
  );

  const value = useMemo<FitnessContextType>(() => ({
    // Offline mode has no cloud backup, so nothing is "waiting" for one.
    pendingBackup: expectsCloud ? pendingBackup : 0,
    routines: visibleRoutines,
    checkins,
    profile,
    exercises: EXERCISES_DATABASE,
    weeklySplit,
    workoutHistory,
    weightHistory,
    bodyMeasurements,
    activeWorkout,
    aiChatHistory,
    themeName,
    isOnline,
    isLoading,
    isAuthenticated,
    activeRestTimer,
    meals,
    mealsToday,
    totalConsumedCalories,
    totalConsumedProtein,
    totalConsumedCarbs,
    totalConsumedFats,
    cloudChecked,
    hasHistory,
    planSetupRequested,
    ...actions,
  }), [actions, profile, weeklySplit, workoutHistory, weightHistory, bodyMeasurements, activeWorkout, aiChatHistory, themeName, isOnline, isLoading, isAuthenticated, activeRestTimer, meals, mealsToday, totalConsumedCalories, totalConsumedProtein, totalConsumedCarbs, totalConsumedFats, cloudChecked, hasHistory, planSetupRequested, pendingBackup, expectsCloud, visibleRoutines, checkins]);

  return (
    <FitnessContext.Provider value={value}>
      {children}
    </FitnessContext.Provider>
  );
});

export const useFitnessApp = () => {
  const context = useContext(FitnessContext);
  if (!context) {
    throw new Error('useFitnessApp must be used within a FitnessAppProvider');
  }
  return context;
};
