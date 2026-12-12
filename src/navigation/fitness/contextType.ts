import { AIChatMessage, BodyMeasurement, Exercise, FoodMealLog, MuscleGroup, UserProfile, WeightEntry, WorkoutSession, WorkoutSet, WorkoutSplitDay, DayCheck, Routine } from '../../types/fitness';
import { AppThemeName } from '../../theme/appTheme';
import { CoachReply } from '../../services/geminiAiService';


export interface FitnessContextType {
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
