import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { StatusBar } from 'expo-status-bar';
import { reloadAppAsync } from 'expo';
import {
  GoogleSignin,
  isCancelledResponse,
  isErrorWithCode,
  isSuccessResponse,
  isGoogleSigninNativeAvailable,
  statusCodes,
} from '../services/googleAuth';
import React, { createContext, ReactNode, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  Alert,
  AppState,
  Keyboard,
  Linking,
  Platform,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from '../components/KeyboardAvoidingView';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ACTIVE_ENV } from '../config/active-env';
import {
  cleanAuthError,
  loginWithEmail,
  loginWithGoogleIdToken,
  logoutUser as firebaseLogout,
  onAuthChange,
  registerWithEmail,
  resetPassword,
  updateUserProfile,
} from '../services/firebase';
import {
  canUseCloudSync,
  deleteFromCloud,
  saveToCloud,
  setActiveCloudUid,
  setCloudNetworkEnabled,
  subscribeToCloudCollection,
} from '../services/sync';

import {
  AuthMode,
  BillCalendarEvent,
  BottomTabItem,
  CreditCard,
  DebtPayment,
  DebtRecord,
  DebtType,
  FinanceInsight,
  Frequency,
  HisabState,
  Investment,
  Loan,
  ModuleItem,
  SalaryRecord,
  SavingsGoal,
  Tab,
  Transaction,
  TxType,
} from '../types';

import { AuthGate } from '../components/AuthGate';
import { AppToast, ToastConfig } from '../components/AppToast';
import { getAppTheme } from '../theme/appTheme';
import { isLoanActive } from '../utils/loans';
import { localDateISO, localMonthISO } from '../utils/date';
import { groqChatViaProxy, transcribeAudioFile, isAiProxyAvailable } from '../services/aiProxy';
import { normalizeAppLock, shouldRelockAfter } from '../services/appLock';
import { loadStateSecrets, splitStateSecrets } from '../services/secureStorage';
import { onReminderTapped, syncDueReminders } from '../services/dueReminders';
import { dueRecurringEntries } from '../utils/recurringAuto';
import { budgetCrossings } from '../utils/budgetAlerts';
import { detectInvestmentKind, holdingChangeForEntry, isBoxWithdrawal, isSavingsBox, RD_CATEGORY, SAVINGS_BOX_CATEGORY } from '../utils/investmentEntry';
import { depositInfo } from '../utils/depositMath';
import { catchUpCardBills, cardDues, defaultBillDays, startCardTracking } from '../utils/cardDues';
import { resolveCardEntries } from '../utils/cardEntry';
import { detectEmiPurchase, emiPlanFor } from '../utils/emiEntry';
import { emiSplit } from '../utils/loanMath';
import { debtForRepayment, detectDebtAction, loanForEmi } from '../utils/debtEntry';
import { debtPayments, debtTxTitle, entriesOfRecord, findLegacyDebtTx, recordUpdateForEntry, withDebtTotals, type RecordKind } from '../utils/links';
import {
  normalizeDebtLine,
  normalizeInvestmentLine,
  normalizeLoanLine,
  normalizeSalaryLine,
  parseDebtLine,
  parseInvestmentLine,
  parseLoanLine,
  parseSalaryLine,
  quickLinePrompt,
  type QuickLineKind,
} from '../utils/quickLine';
import { useTodayISO } from '../hooks/useTodayISO';
import { readState, writeState } from '../services/stateStore';
import { parseQuickAction, QuickAction } from '../utils/quickActions';
import { useAppMode } from './AppModeContext';
import { LedgerSummary, monthSummary, netOf, summariseLedger } from '../utils/ledger';
import { formatMoney, parseAmount, splitEvenly, sumBy, toPaise, fromPaise } from '../utils/money';
import { LOCAL_DATA_OWNER, scopedStorageKey, TITANFIT_STORAGE_KEYS } from '../services/dataOwner';
import { cmpStr } from '../utils/fastFormat';

const STORAGE_KEY = 'dailyhisab.mobile.state.v2';
const oldStorageKey = 'dailyhisab.mobile.state.v1';
const LOCAL_ONLY_KEY = 'dailyhisab.auth.localOnly';
const CACHED_USER_KEY = 'dailyhisab.auth.user';
const DELETED_IDS_STORAGE_KEY = 'dailyhisab.deleted_ids.v1';
const categories = ['Food', 'Bills', 'Transport', 'Shopping', 'Entertainment', 'Health', 'F&O Trading', 'Stocks', 'EMI', 'Investment', 'Income', 'Others'];
const paymentMethods = ['UPI', 'Cash', 'Credit Card', 'NetBanking', 'Auto-Debit'];
const modules: Array<{ id: Tab; label: string; shortLabel: string; icon: string; description: string }> = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: '📊', description: 'Balance, insights and recent ledger' },
  { id: 'hisab', label: 'Daily Hisab', shortLabel: 'Hisab', icon: '📝', description: 'Smart voice/text and manual entries' },
  { id: 'loans', label: 'Loans & EMIs', shortLabel: 'Loans', icon: '💳', description: 'Principal, EMI and payoff progress' },
  { id: 'invest', label: 'Investments & SIP', shortLabel: 'Invest', icon: '📈', description: 'Portfolio, SIP and platforms' },
  { id: 'salary', label: 'Salary & Income', shortLabel: 'Salary', icon: '💵', description: 'Gross, deductions and net credit' },
  { id: 'debts', label: 'Udhar & Debts', shortLabel: 'Udhar', icon: '🤝', description: 'Lent, borrowed and settlements' },
  { id: 'planner', label: 'Planner & Goals', shortLabel: 'Planner', icon: '🎯', description: 'EMI, SIP, cards and recurring dues' },
  { id: 'budgets', label: 'Budgets & Backup', shortLabel: 'Backup', icon: '⚙️', description: 'Budgets, cards, backup and app keys' },
];
const bottomTabs: BottomTabItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: '📊' },
  { id: 'hisab', label: 'Hisab', icon: '📝' },
  { id: 'voice', label: 'Voice AI', icon: '🎙️' },
  { id: 'debts', label: 'Udhar', icon: '🤝' },
  { id: 'budgets', label: 'Settings', icon: '⚙️' },
];
const routeByTab: Record<Tab, string> = {
  dashboard: 'dashboard',
  hisab: 'hisab',
  loans: 'loans',
  invest: 'invest',
  salary: 'salary',
  debts: 'debts',
  planner: 'planner',
  budgets: 'budgets',
  notifications: 'notifications',
};

export type HisabAppContextType = {
  activeTab: Tab;
  modules: ModuleItem[];
  syncStatus: string;
  localOnly: boolean;
  /** False while the phone has no internet connection. */
  networkOnline: boolean;
  user: any;
  theme: HisabState['theme'];
  currency: string;
  pinEnabled?: boolean;
  lock: () => void;
  patchState: (partial: Partial<HisabState>) => void;
  isLocked: boolean;
  securityPin?: string;
  biometricEnabled?: boolean;
  isRecording: boolean;
  isTranscribing: boolean;
  recordingDuration: number;
  transcribedText: string;
  voiceParsedEntries: Transaction[];
  voiceModalOpen: boolean;
  setVoiceModalOpen: (open: boolean) => void;
  phonePeModalOpen: boolean;
  setPhonePeModalOpen: (open: boolean) => void;
  activeModalOpen: boolean;
  setActiveModalOpen: (open: boolean) => void;
  confirmVoiceEntries: (entries: Transaction[]) => void;
  editVoiceInHisab: (text: string) => void;
  resetVoiceState: () => void;
  startRecording: () => Promise<void>;
  stopRecording: () => Promise<void>;
  handleVoiceSuggestion: (text: string) => Promise<void>;
  authReady: boolean;
  shouldShowAuthGate: boolean;
  renderScreen?: (tab: Tab) => ReactNode;
  renderAuthGate: () => ReactNode;
  openTab: (tab: Tab) => void;
  setCurrentTab: (tab: Tab) => void;
  openAuth: () => void;
  toggleVoiceEntry: () => void;
  unlock: () => void;
  setAppLockPin: (pinHash: string | null) => void;
  upgradePinHash: (pinHash: string) => void;
  resetAppLockAfterVerification: () => void;
  eraseLocalDataAndSignOut: () => Promise<void>;
  pinNeedsUpdate?: boolean;
  getThemeBg: () => string;
  logoutUser: () => Promise<void>;
  /** Records on this phone not yet confirmed in the cloud. */
  pendingBackupCount: number;
  /** Uploads waiting records now and reports the result. */
  backUpNow: () => Promise<void>;
  saveProfile: (updated: { displayName: string }) => Promise<void>;
  changePassword: () => Promise<void>;
  toast: ToastConfig | null;
  showToast: (config: ToastConfig) => void;
  dismissToast: () => void;
  actionLoading: { visible: boolean; message: string };
  withActionLoader: (message: string, action: () => void | Promise<void>, toastOnComplete?: ToastConfig) => void;
  isRefreshing: boolean;
  onRefresh: () => Promise<void>;
  loaded: boolean;
  /** True until this account's records have arrived (local load, then the first cloud snapshot). */
  dataSettling: boolean;
  /** Firebase uid, 'local' for offline mode, or null when signed out; TitanFit keys its storage by it. */
  dataOwner: string | null;
  /** True once Firebase Auth has confirmed the account whose records are on screen; cloud reads/writes are safe. */
  cloudOwnerReady: boolean;
  isTabReady: (tab: Tab) => boolean;
  unreadNotifCount: number;
  setUnreadNotifCount: (count: number) => void;
  quickText: string;
  setQuickText: (text: string) => void;
  categoryFilter: string;
  setCategoryFilter: (category: string) => void;
  openCategoryInHisab: (category: string, type?: string) => void;
  typeFilter: string;
  dateFilter: string;
  openDayInHisab: (dateISO: string, typeName?: string) => void;
  setTypeFilter: (type: string) => void;
  filterTrigger: number;
  // Exposed for tab screens and HisabScreenFrame
  state: HisabState;
  setState: React.Dispatch<React.SetStateAction<HisabState>>;
  defaultState: HisabState;
  txs: Transaction[];
  currentMonth: string;
  metrics: any;
  /** Exact per-month and all-time totals of the whole ledger; O(1) lookups for screens. */
  ledger: LedgerSummary;
  categories: string[];
  paymentMethods: string[];
  form: Record<string, string>;
  setForm: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  manual: any;
  setManual: React.Dispatch<React.SetStateAction<any>>;
  shiftMonth: (delta: number) => void;
  /** Jump straight to a month, as YYYY-MM. */
  setMonth: (monthYear: string) => void;
  removeTransaction: (id: string) => void;
  addTransactions: (items: Transaction[], toastMsg?: string) => void;
  editTransaction: (tx: Transaction) => void;
  saveManual: () => boolean;
  cancelManualEdit: () => void;
  saveSmartEntry: (overrideText?: string) => void;
  parseHisab: (text: string) => Transaction[];
  patch: (patchValue: Partial<HisabState> | ((current: HisabState) => Partial<HisabState>)) => void;
  addLoan: (customPayload?: Partial<Loan> & { creditToBalance?: boolean }) => void;
  payEmi: (loan: Loan) => void;
  removeLoan: (loanId: string) => void;
  addInvestment: (customPayload?: Partial<Investment> & { deductNow?: boolean }) => void;
  /** Savings box: puts money in (cut from the balance). */
  addToBox: (inv: Investment, amount: number) => void;
  /** Savings box: takes money out (back into the balance). */
  takeFromBox: (inv: Investment, amount: number) => void;
  paySip: (inv: Investment) => void;
  removeInvestment: (id: string) => void;
  numeric: (value: string | number | undefined) => number;
  addSalary: (customPayload?: Partial<SalaryRecord>) => boolean;
  creditSalary: (record: SalaryRecord) => void;
  removeSalary: (id: string) => void;
  /** Saves the salary form over an existing record; its Daily Hisab entry follows. */
  updateSalary: (id: string) => boolean;
  addDebt: (payload?: any) => void;
  settleDebt: (id: string, amount: number, details?: { date?: string; note?: string }) => void;
  updateDebt: (id: string, changes: DebtEdit) => void;
  removeDebtPayment: (debtId: string, paymentId: string) => void;
  removeDebt: (id: string) => void;
  /** One typed line on the Udhar, Loans, Investments or Salary page; resolves to an error to show, or null when saved. */
  addFromLine: (kind: QuickLineKind, text: string) => Promise<string | null>;
  generateRecurringForMonth: (monthYear?: string) => void;
  addRecurring: (customPayload?: any) => void;
  toggleRecurring: (id: string) => void;
  removeRecurring: (id: string) => void;
  /** Turns "add the entry by itself on the due day" on or off for a recurring rule. */
  toggleRecurringAutoAdd: (id: string) => void;
  getCreditCardSpend: (cardId: string, monthYear?: string) => number;
  monthlyInsights: FinanceInsight[];
  billCalendarEvents: BillCalendarEvent[];
  addCreditCard: (customPayload?: Partial<CreditCard>) => void;
  removeCreditCard: (id: string) => void;
  recordCardPayment: (card: CreditCard, amount?: number) => void;
  /** What a card owes now (running balance). */
  getCardDues: (cardId: string) => number;
  addGoal: (customPayload?: Partial<SavingsGoal>) => void;
  removeGoal: (id: string) => void;
  contributeGoal: (goal: SavingsGoal) => void;
  addSplitExpense: () => void;
  backupText: string;
  setBackupText: (text: string) => void;
  importText: string;
  setImportText: (text: string) => void;
  buildBackup: () => void;
  importBackup: () => void;
};

type HisabAppContextValue = HisabAppContextType;

const HisabAppContext = createContext<HisabAppContextValue | null>(null);

/**
 * Re-renders on EVERY change to Hisab state. Use only where most of the state is needed
 * (the screen frame). Everywhere else prefer useHisabSelector / useHisabAction, which only
 * re-render when the picked value changes — that is what keeps the app fast.
 */
export function useHisabApp() {
  const context = useContext(HisabAppContext);
  if (!context) {
    throw new Error('useHisabApp must be used inside HisabAppProvider');
  }
  return context;
}

type HisabStore = {
  get: () => HisabAppContextValue;
  subscribe: (listener: () => void) => () => void;
};

/** Stable for the provider's lifetime, so reading it never re-renders anything by itself. */
const HisabStoreContext = createContext<HisabStore | null>(null);

function useHisabStore() {
  const store = useContext(HisabStoreContext);
  if (!store) throw new Error('Hisab hooks must be used inside HisabAppProvider');
  return store;
}

/**
 * Subscribes to one slice of the app state; the component re-renders only when that slice
 * changes (by ===). Return primitives or existing objects, never a new object/array literal.
 */
export function useHisabSelector<T>(selector: (app: HisabAppContextType) => T): T {
  const store = useHisabStore();
  return useSyncExternalStore(store.subscribe, () => selector(store.get()));
}

type ActionKey = Extract<{
  [K in keyof HisabAppContextType]-?: NonNullable<HisabAppContextType[K]> extends (...args: any[]) => any ? K : never;
}[keyof HisabAppContextType], keyof HisabAppContextType>;

/**
 * A stable function that always calls the latest version of an action from the provider.
 * Never causes a re-render, so components that only need actions stay still while data changes.
 */
export function useHisabAction<K extends ActionKey>(key: K): HisabAppContextType[K] {
  const store = useHisabStore();
  return useMemo(
    () => ((...args: unknown[]) => (store.get()[key] as unknown as (...a: unknown[]) => unknown)(...args)) as HisabAppContextType[K],
    [store, key],
  );
}

const uid = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`;
const today = () => localDateISO();
const monthNow = () => localMonthISO();
function normalizeDateToISO(dateStr?: string): string {
  if (!dateStr) return today();
  const trimmed = dateStr.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    return trimmed.slice(0, 10);
  }
  const parsed = new Date(trimmed);
  if (!isNaN(parsed.getTime())) {
    return localDateISO(parsed);
  }
  return today();
}
const numeric = (value: string | number | undefined) => parseAmount(value);

export type DebtEdit = { personName?: string; amount?: number | string; type?: DebtType; dueDate?: string; notes?: string; interestRate?: number };

/** Runs `fn` when the JS thread is idle (after touches and animations), like the retired InteractionManager. */
const whenIdle = (fn: () => void) => {
  const idle = (globalThis as any).requestIdleCallback as ((cb: () => void, opts?: { timeout: number }) => number) | undefined;
  if (idle) idle(fn, { timeout: 2000 });
  else setTimeout(fn, 0);
};
const clampDay = (value: number) => Math.min(31, Math.max(1, Math.round(value || 1)));
const money = formatMoney;
const csvCell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;

const defaultState: HisabState = {
  schemaVersion: 2,
  currency: '₹',
  theme: 'light',
  pinEnabled: false,
  securityPin: '',
  biometricEnabled: true,
  groqKey: '',
  transactions: [],
  loans: [],
  investments: [],
  salary: [],
  debts: [],
  recurringRules: [],
  creditCards: [],
  savingsGoals: [],
  // Categories are listed so they can be edited, but no limit is set until the user chooses one.
  budgets: {
    Food: 0,
    Bills: 0,
    Transport: 0,
    Shopping: 0,
    Entertainment: 0,
    Health: 0,
  },
};

// Whole-word keyword lists (an optional plural "s"/"es" is allowed), so "car" never matches
// "card" and "bus" never matches "business". Order matters: earlier categories win.
const CATEGORY_KEYWORDS: Array<[string, string[]]> = [
  // Checked first: payments that look like other categories but are bills (LIC is a premium, not an
  // investment; "water bill" is a bill even though "water" alone is Food).
  ['Bills', ['lic', 'lic premium', 'lic payment', 'insurance', 'insurance premium', 'policy premium', 'mediclaim', 'term plan', 'water bill', 'water tax', 'electricity bill', 'gas bill', 'phone bill', 'mobile bill', 'wifi bill']],
  ['Income', ['salary', 'credited', 'income', 'bonus', 'freelance', 'client', 'stipend', 'dividend', 'refund', 'cashback', 'interest received']],
  ['EMI', ['emi', 'loan', 'car loan', 'home loan', 'personal loan', 'credit card bill', 'card bill']],
  ['Investment', ['sip', 'stock', 'mutual fund', 'mutual', 'gold', 'sgb', 'invest', 'investment', 'groww', 'zerodha', 'upstox', 'crypto', 'bitcoin', 'etf', 'ppf', 'fd', 'rd', 'nps']],
  ['Transport', ['petrol', 'diesel', 'cng', 'fuel', 'uber', 'ola', 'rapido', 'taxi', 'cab', 'auto', 'rickshaw', 'toto', 'bus', 'train', 'irctc', 'metro', 'flight', 'parking', 'toll', 'fastag', 'bike service', 'car service', 'ticket', 'number plate']],
  ['Food', [
    'grocery', 'groceries', 'food', 'fish', 'mach', 'machh', 'chicken', 'mutton', 'egg', 'dim', 'meat', 'paneer', 'fruit', 'vegetable', 'veg', 'sabzi', 'sabji', 'sobji',
    'doodh', 'milk', 'curd', 'dahi', 'bread', 'rice', 'chal', 'dal', 'atta', 'oil', 'sugar', 'salt', 'onion', 'potato', 'aloo', 'tomato', 'bazaar', 'bazar', 'market', 'kirana',
    'restaurant', 'hotel', 'cafe', 'dhaba', 'canteen', 'swiggy', 'zomato', 'zepto', 'blinkit', 'instamart', 'bigbasket', 'dmart',
    'tea', 'chai', 'coffee', 'snack', 'snacks', 'breakfast', 'lunch', 'dinner', 'tiffin', 'sweet', 'mishti', 'biryani', 'burger', 'pizza',
    'idli', 'dosa', 'vada', 'samosa', 'roti', 'paratha', 'luchi', 'puri', 'momo', 'momos', 'chowmein', 'roll', 'thali', 'juice', 'cake', 'icecream', 'ice cream', 'water bottle',
    // vegetables (English, Hindi, Bengali, and common misspellings)
    'vegetables', 'vegitable', 'vegitables', 'vegetable', 'veggies', 'sabzee', 'sabjee', 'tarkari', 'torkari', 'shak', 'saag',
    'pea', 'peas', 'green peas', 'matar', 'mattar', 'motorshuti', 'koraishuti', 'beans', 'french beans', 'borboti', 'cabbage', 'bandhakopi', 'patta gobi',
    'cauliflower', 'phulkopi', 'gobi', 'gobhi', 'brinjal', 'baingan', 'begun', 'eggplant', 'carrot', 'gajar', 'radish', 'mooli', 'mula', 'beetroot', 'beet',
    'spinach', 'palak', 'pumpkin', 'kaddu', 'kumro', 'bottle gourd', 'lauki', 'lau', 'pointed gourd', 'parwal', 'potol', 'bitter gourd', 'karela', 'korola',
    'ladyfinger', 'lady finger', 'okra', 'bhindi', 'dherosh', 'cucumber', 'kheera', 'sosa', 'capsicum', 'shimla mirch', 'mushroom', 'corn', 'bhutta', 'sweet corn',
    'pyaj', 'pyaaz', 'peyaj', 'piyaj', 'aalu', 'alu', 'tamatar', 'garlic', 'lehsun', 'rasun', 'ginger', 'adrak', 'ada', 'chilli', 'chili', 'mirchi', 'lonka', 'lanka',
    'coriander', 'dhania', 'dhonepata', 'pudina', 'mint', 'lemon', 'nimbu', 'lebu', 'curry leaves',
    // fruits
    'banana', 'kela', 'kola', 'apple', 'seb', 'mango', 'aam', 'orange', 'santra', 'komola', 'grapes', 'angoor', 'papaya', 'papita', 'pepe', 'guava', 'amrood', 'peyara',
    'watermelon', 'tarbooz', 'tormuj', 'pineapple', 'anaras', 'pomegranate', 'anar', 'bedana', 'coconut', 'nariyal', 'daab', 'narkel', 'jackfruit', 'kathal', 'litchi', 'lichu', 'dates', 'khajur', 'berries',
    // staples, spices and dairy
    'flour', 'maida', 'besan', 'sooji', 'suji', 'poha', 'chira', 'oats', 'muri', 'murmura', 'chana', 'chhola', 'rajma', 'moong', 'masoor', 'toor', 'arhar', 'urad', 'pulses', 'lentil', 'lentils',
    'masala', 'spice', 'spices', 'haldi', 'turmeric', 'jeera', 'cumin', 'mustard', 'sarso', 'shorshe', 'ghee', 'butter', 'makhan', 'cheese', 'lassi', 'buttermilk', 'chaas', 'ghol', 'honey', 'jam', 'sauce', 'ketchup', 'pickle', 'achar',
    'prawn', 'prawns', 'chingri', 'crab', 'kakra', 'rui', 'katla', 'ilish', 'hilsa', 'pomfret', 'pabda', 'tangra', 'eggs', 'anda', 'dimer', 'murgi', 'pork', 'beef',
    // snacks, sweets and drinks
    'biscuit', 'biscuits', 'chips', 'namkeen', 'chanachur', 'bhujia', 'maggi', 'noodles', 'pasta', 'chocolate', 'toffee', 'rasgulla', 'rosogolla', 'sandesh', 'jalebi', 'laddu', 'mithai',
    'cold drink', 'soft drink', 'coke', 'pepsi', 'sprite', 'thums up', 'frooti', 'maaza', 'soda', 'lassi', 'shake', 'milkshake', 'puchka', 'phuchka', 'golgappa', 'pani puri', 'chaat', 'jhalmuri', 'ghugni',
    'sandwich', 'fries', 'kfc', 'mcdonald', 'mcdonalds', 'dominos', 'subway', 'haldiram', 'meal', 'meals', 'khana', 'khabar',
    // plates of food, water, noodles (all common spellings) and dairy sweets
    'plate', 'half plate', 'full plate', 'water', 'drinking water', 'mineral water', 'water jar', 'jar water', 'bisleri', 'kinley', 'aquafina', 'pani',
    'chowmin', 'choumin', 'chaumin', 'chaomin', 'chowmien', 'chow mein', 'hakka', 'hakka noodles', 'noodle', 'manchurian', 'fried rice', 'thukpa',
    'khoya', 'khowa', 'khoa', 'mawa', 'rabri', 'rabdi', 'kheer', 'payesh', 'peda', 'barfi', 'gulab jamun', 'rasmalai', 'kulfi', 'misti doi', 'mishti doi',
    'kachori', 'pakora', 'pakoda', 'bhajiya', 'telebhaja', 'chop', 'cutlet', 'egg roll', 'kathi roll', 'shawarma', 'kebab', 'tikka', 'tandoori', 'naan', 'kulcha',
  ]],
  ['Bills', ['bill', 'electricity', 'bijli', 'current bill', 'rent', 'ghar bhada', 'wifi', 'broadband', 'internet', 'jio', 'airtel', 'vi recharge', 'mobile recharge', 'recharge', 'cylinder', 'gas', 'indane', 'water bill', 'society', 'maintenance', 'dth']],
  ['Health', ['medicine', 'medicines', 'doctor', 'hospital', 'health', 'pharmacy', 'chemist', 'apollo', 'medplus', 'clinic', 'lab test', 'blood test', 'dental', 'dentist', 'tablet', 'syrup', 'gym', 'protein', 'ors', 'electral', 'glucose', 'glucon d', 'vitamin', 'paracetamol', 'dolo', 'crocin', 'antiseptic', 'dettol', 'savlon', 'bandage', 'band aid', 'ointment', 'injection', 'checkup', 'medical']],
  ['Entertainment', ['movie', 'netflix', 'prime', 'hotstar', 'spotify', 'youtube premium', 'game', 'entertainment', 'cinema', 'pvr', 'inox', 'theatre', 'outing', 'party', 'trip', 'vacation']],
  ['Shopping', ['pant', 'jeans', 'shoe', 'shirt', 'tshirt', 'dress', 'saree', 'kurta', 'amazon', 'flipkart', 'myntra', 'meesho', 'ajio', 'shopping', 'clothes', 'cloth', 'sneaker', 'bag', 'cosmetics', 'makeup', 'mall', 'watch']],
];

const CATEGORY_PATTERNS = CATEGORY_KEYWORDS.map(([category, words]) => [
  category,
  new RegExp(`(^|[^a-z])(${words.map(w => w.replace(/ /g, '\\s+')).join('|')})(e?s)?(?![a-z])`, 'i'),
] as const);

// Single-word food names of 5+ letters, for catching spelling variants ("dhaniya" ~ "dhania").
const FOOD_WORDS = (CATEGORY_KEYWORDS.find(([category]) => category === 'Food')?.[1] || []).filter(w => w.length >= 5 && !w.includes(' '));

/** True when a and b differ by at most one inserted, removed or changed letter. */
function withinOneEdit(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (a.length < b.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

function categoryFor(text: string): string {
  const source = text.toLowerCase();
  const exact = CATEGORY_PATTERNS.find(([, pattern]) => pattern.test(source))?.[0];
  if (exact) return exact;
  const words = source.split(/[^a-z]+/).filter(w => w.length >= 5);
  return words.some(w => FOOD_WORDS.some(f => withinOneEdit(w, f))) ? 'Food' : 'Others';
}

const KNOWN_CATEGORIES = new Set(CATEGORY_KEYWORDS.map(([category]) => category));

/**
 * The AI's category, unless it is missing, unknown or "Others" — then the item name (and failing
 * that the full sentence) is matched against the keyword lists, so "200 green peas" is Food.
 */
function resolveCategory(aiCategory: unknown, title: string, sentence: string): string {
  // A clear keyword in the item's own name (LIC, khoya, chowmein, water…) is more reliable than
  // the AI's guess, so it wins. The AI decides only when the name has no known keyword.
  const fromTitle = categoryFor(title);
  if (fromTitle !== 'Others') return fromTitle;
  const fromAi = typeof aiCategory === 'string' ? aiCategory.trim() : '';
  if (fromAi && fromAi !== 'Others' && KNOWN_CATEGORIES.has(fromAi)) return fromAi;
  return categoryFor(sentence);
}

// Categories a plain spend can be moved into without changing its type.
const SPEND_CATEGORIES = new Set(['Food', 'Transport', 'Bills', 'Health', 'Entertainment', 'Shopping']);

/** Re-checks entries saved as "Others" (e.g. "Green peas") against the keyword lists. */
function recategorizeOthers(transactions: Transaction[]): Transaction[] {
  let changed = false;
  const next = transactions.map(tx => {
    if (tx.type !== 'expense' || (tx.category && tx.category !== 'Others')) return tx;
    const guess = categoryFor(tx.title || '');
    if (!SPEND_CATEGORIES.has(guess)) return tx;
    changed = true;
    return { ...tx, category: guess };
  });
  return changed ? next : transactions;
}

function parseHisab(text: string): Transaction[] {
  return text
    .split(/\n|,|;|\band\b|\baur\b/gi)
    .map(part => part.trim())
    .filter(Boolean)
    .map(part => {
      const amountMatch = part.match(/(?:rs\.?|inr|rupees?|taka|₹)?\s*([0-9]+(?:\.[0-9]+)?)/i);
      const amount = amountMatch ? Number(amountMatch[1]) : 0;
      if (!amount) return null;
      const category = categoryFor(part);
      const lower = part.toLowerCase();
      const type: TxType = /salary|credited|received|income|bonus|stipend|freelance|cashback|refund|borrowed from|pela|mil gaya/i.test(lower)
        ? 'income'
        : /sip|invest|mutual|stock|gold|share|zerodha|groww|\bfd\b|\brd\b|fixed\s*deposit|recurring\s*deposit|\bppf\b|\bnps\b/i.test(lower)
          ? 'investment'
          : /emi|loan|card bill/i.test(lower)
            ? 'emi'
            : 'expense';
      const title = part
        .replace(amountMatch?.[0] || '', '')
        .replace(/\b(paid|for|via|rs|inr|rupees|rupay|rupaye|taka|credited|received|spent|on|diya|deya|kinlam|kharid|gaya|gaye)\b/gi, '')
        .replace(/₹/g, '')
        .trim()
        .replace(/\s+/g, ' ') || category;
      const paymentMethod = /cash|nagad/i.test(part) ? 'Cash' : /card|credit/i.test(part) ? 'Credit Card' : /netbank/i.test(part) ? 'NetBanking' : 'UPI';
      return { id: uid(), title, amount, category, paymentMethod, type, date: today(), notes: part };
    })
    .filter(Boolean) as Transaction[];
}

function migrateState(raw: any): HisabState {
  if (!raw) return defaultState;
  const baseState: HisabState = raw.schemaVersion === 2
    ? { ...defaultState, ...raw, budgets: { ...defaultState.budgets, ...(raw.budgets || {}) } }
    : {
        ...defaultState,
        groqKey: raw.groqKey || '',
        transactions: Array.isArray(raw.transactions) ? raw.transactions.map((tx: any) => ({
          id: tx.id || uid(),
          date: normalizeDateToISO(tx.date),
          title: tx.title || 'Hisab entry',
          amount: numeric(tx.amount),
          category: tx.category === 'Salary' ? 'Income' : tx.category === 'Investments' ? 'Investment' : tx.category || 'Others',
          type: tx.type === 'income' ? 'income' : 'expense',
          paymentMethod: tx.paymentMethod || 'UPI',
          notes: tx.notes,
        })) : [],
        debts: Array.isArray(raw.debts) ? raw.debts.map((d: any) => ({
          id: d.id || uid(),
          personName: d.personName || 'Person',
          type: d.type || 'lent',
          amount: numeric(d.amount),
          settledAmount: d.settled ? numeric(d.amount) : 0,
          date: d.date || today(),
          status: d.settled ? 'settled' : 'pending',
        })) : [],
        investments: Array.isArray(raw.holdings) ? raw.holdings.map((h: any) => ({
          id: h.id || uid(),
          name: h.name || 'Investment',
          category: h.kind || 'Investment',
          type: h.kind || 'SIP',
          monthlySip: 0,
          totalInvested: numeric(h.amount),
          currentValue: numeric(h.amount),
          platform: '',
          startDate: today(),
        })) : [],
        loans: Array.isArray(raw.loans) ? raw.loans.map((l: any) => ({
          id: l.id || uid(),
          name: l.name || 'Loan',
          lender: l.lender || '',
          totalPrincipal: numeric(l.totalPrincipal || l.principal || l.remainingAmount),
          remainingAmount: numeric(l.remainingAmount || l.principal || l.totalPrincipal),
          monthlyEmi: numeric(l.monthlyEmi || l.emi),
          interestRate: numeric(l.interestRate || l.rate),
          emiDay: clampDay(numeric(l.emiDay || 5)),
          status: l.status === 'Paid Off' ? 'Paid Off' : 'Active',
        })) : [],
        salary: Array.isArray(raw.salary)
          ? raw.salary
          : raw.salary && typeof raw.salary === 'object' && raw.salary.gross && raw.salary.company && raw.salary.company !== 'Salary'
            ? [{
              id: uid(),
              monthYear: monthNow(),
              company: raw.salary.company,
              grossAmount: numeric(raw.salary.gross),
              deductions: numeric(raw.salary.deductions),
              netAmount: numeric(raw.salary.credited || numeric(raw.salary.gross) - numeric(raw.salary.deductions)),
              receivedDate: today(),
              status: 'credited',
            }]
            : [],
        budgets: { ...defaultState.budgets, ...(raw.budgets || {}) },
      };

  if (Array.isArray(baseState.transactions)) {
    baseState.transactions = recategorizeOthers(baseState.transactions.map(tx => ({
      ...tx,
      date: normalizeDateToISO(tx.date),
    })));
  }
  return baseState;
}

function mergeById<T extends { id?: string }>(local: T[], cloud: T[], deletedIds?: Set<string>): T[] {
  const merged = new Map<string, T>();
  local.forEach(item => {
    if (item?.id && (!deletedIds || !deletedIds.has(item.id))) {
      merged.set(item.id, item);
    }
  });
  cloud.forEach(item => {
    if (item?.id && (!deletedIds || !deletedIds.has(item.id))) {
      merged.set(item.id, item);
    }
  });
  return Array.from(merged.values());
}

function haveItemsChanged<T extends { id?: string }>(a: T[], b: T[]): boolean {
  if (a === b) return false;
  if (a.length !== b.length) return true;
  return a.some((itemA, i) => {
    const itemB = b[i];
    if (itemA === itemB) return false;
    if (!itemA || !itemB) return true;
    const keys = new Set([...Object.keys(itemA), ...Object.keys(itemB)]);
    return Array.from(keys).some(key => {
      const va = (itemA as any)[key];
      const vb = (itemB as any)[key];
      if (va === vb) return false;
      return typeof va === 'object' && typeof vb === 'object' ? JSON.stringify(va) !== JSON.stringify(vb) : true;
    });
  });
}

function isDummyDataItem(_item: any) {
  return false;
}

function removeDummyDataItems<T>(items: T[]): T[] {
  return items || [];
}

function removeDummyDataFromState(data: HisabState): HisabState {
  return data;
}

function hasDummyData(_data: HisabState) {
  return false;
}

type CloudArrayKey = 'transactions' | 'salary' | 'loans' | 'investments' | 'debts' | 'recurringRules' | 'creditCards' | 'savingsGoals';

/** Per-account list of records not yet confirmed in the cloud (see the backup queue). */
const PENDING_BACKUP_KEY = 'dailyhisab.pendingBackup';

const cloudArrayCollections: Array<[CloudArrayKey, CloudArrayKey]> = [
  ['transactions', 'transactions'],
  ['salary', 'salary'],
  ['loans', 'loans'],
  ['investments', 'investments'],
  ['debts', 'debts'],
  ['recurringRules', 'recurringRules'],
  ['creditCards', 'creditCards'],
  ['savingsGoals', 'savingsGoals'],
];
/** Collections stored as their own local entries, so an edit rewrites only what changed. */
const LOCAL_PART_KEYS = cloudArrayCollections.map(([, key]) => key);

/**
 * The exact objects last known to match the cloud. State updates are immutable, so an item whose
 * reference is unchanged needs no upload; this keeps each sync proportional to what was edited
 * instead of re-serialising every record.
 */
type SyncedItems = {
  items: Record<CloudArrayKey, Map<string, unknown>>;
  budgets: string;
};

// Budgets are one small object, compared by content so key order and merges don't matter.
const budgetsKey = (budgets: Record<string, number> | undefined) =>
  JSON.stringify(Object.keys(budgets || {}).sort().map(key => [key, budgets![key]]));

function emptySyncedItems(): SyncedItems {
  return {
    items: Object.fromEntries(cloudArrayCollections.map(([, key]) => [key, new Map()])) as SyncedItems['items'],
    budgets: '',
  };
}

function hasUnsyncedChanges(data: HisabState, synced: SyncedItems) {
  if (budgetsKey(data.budgets) !== synced.budgets) return true;
  return cloudArrayCollections.some(([, key]) => {
    const known = synced.items[key];
    return data[key].length !== known.size || data[key].some(item => known.get(item.id) !== item);
  });
}

/**
 * Uploads new and edited records. It NEVER deletes from the cloud just because a record is missing
 * on this phone: an empty or half-loaded phone (fresh install, account switch, app reload) must not
 * wipe the account. Cloud deletes happen only for records the person explicitly deleted
 * (markIdDeleted, and its retry for deletes made offline, both keyed by deletedIds).
 */
async function syncStateToCloud(data: HisabState, synced: SyncedItems, deletedIds: Set<string>) {
  const jobs: Promise<unknown>[] = [];
  cloudArrayCollections.forEach(([cloudName, stateKey]) => {
    const known = synced.items[stateKey];
    const currentIds = new Set<string>();
    data[stateKey].forEach(item => {
      currentIds.add(item.id);
      if (known.get(item.id) === item) return;
      jobs.push(saveToCloud(cloudName, item.id, item as unknown as Record<string, unknown>).then(saved => { if (saved) known.set(item.id, item); }));
    });
    Array.from(known.keys()).forEach(id => {
      if (currentIds.has(id)) return;
      if (deletedIds.has(id)) {
        jobs.push(deleteFromCloud(cloudName, id).then(deleted => { if (deleted) known.delete(id); }));
      } else {
        // Not deleted by the person: just forget it here; the cloud copy stays and syncs back down.
        known.delete(id);
      }
    });
  });
  const budgets = budgetsKey(data.budgets);
  if (budgets !== synced.budgets) {
    jobs.push(saveToCloud('settings', 'budgets', { id: 'budgets', categories: data.budgets }).then(saved => { if (saved) synced.budgets = budgets; }));
  }
  await Promise.all(jobs);
}

/**
 * Builds before per-account storage kept one shared copy on the phone. It belongs to whoever was
 * signed in (or offline mode) at upgrade time; with nobody signed in it is dropped so the next
 * account to sign in cannot see it.
 */
async function claimLegacyData(owner: string | null, legacyRaw: string | null) {
  const fitnessKeys = Object.values(TITANFIT_STORAGE_KEYS);
  const fitnessEntries = await AsyncStorage.multiGet(fitnessKeys);
  if (!legacyRaw && fitnessEntries.every(([, value]) => value == null)) return;
  if (owner) {
    const moves: [string, string][] = [];
    if (legacyRaw) moves.push([scopedStorageKey(STORAGE_KEY, owner), legacyRaw]);
    fitnessEntries.forEach(([key, value]) => {
      if (value != null) moves.push([scopedStorageKey(key, owner), value]);
    });
    await AsyncStorage.multiSet(moves);
  }
  await AsyncStorage.multiRemove([STORAGE_KEY, oldStorageKey, ...fitnessKeys]);
}

export function HisabAppProvider({ children }: { children: ReactNode }) {
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const [state, setState] = useState<HisabState>(defaultState);
  const [loaded, setLoaded] = useState(false);
  // Whose records `state` holds: a Firebase uid, LOCAL_DATA_OWNER, or null when signed out.
  const [dataOwner, setDataOwner] = useState<string | null>(null);
  const dataOwnerRef = useRef<string | null>(null);
  const [isLocked, setIsLocked] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<any>(null);
  // The cached user is restored before Firebase Auth; cloud access waits until Auth confirms the same uid.
  const [firebaseUid, setFirebaseUid] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' });
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [syncStatus, setSyncStatus] = useState<'Local' | 'Syncing' | 'Cloud Synced'>('Local');
  const [localOnly, setLocalOnly] = useState(false);
  const [networkOnline, setNetworkOnline] = useState(true);
  const [currentMonth, setCurrentMonth] = useState(monthNow());
  const [quickText, setQuickText] = useState('');
  const [manual, setManual] = useState({ title: '', amount: '', category: 'Food', type: 'expense' as TxType, paymentMethod: 'UPI', cardId: '', date: today(), notes: '', emiBought: false, emiMonths: '' });
  const [form, setForm] = useState<Record<string, string>>({});
  const [backupText, setBackupText] = useState('');
  const [importText, setImportText] = useState('');
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [phonePeModalOpen, setPhonePeModalOpen] = useState(false);
  const [activeModalOpen, setActiveModalOpenState] = useState(false);
  const setActiveModalOpen = useCallback((open: boolean) => {
    setActiveModalOpenState(prev => (prev === open ? prev : open));
  }, []);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [transcribedText, setTranscribedText] = useState('');
  const [voiceParsedEntries, setVoiceParsedEntries] = useState<Transaction[]>([]);
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(audioRecorder);
  const syncedRef = useRef<SyncedItems>(emptySyncedItems());
  // Collections whose first snapshot has arrived; uploads wait for all of them so a fresh launch
  // compares against what the server holds instead of re-uploading every record.
  const hydratedCollectionsRef = useRef<Set<string>>(new Set());
  const [cloudHydrated, setCloudHydrated] = useState(false);
  const hydratedRef = useRef(false);
  const deletedIdsRef = useRef<Set<string>>(new Set());
  const [toast, setToast] = useState<ToastConfig | null>(null);
  const [actionLoading, setActionLoading] = useState<{ visible: boolean; message: string }>({ visible: false, message: '' });
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [filterTrigger, setFilterTrigger] = useState<number>(0);
  // One day (YYYY-MM-DD) to show on the Hisab page, set from the dashboard's day-by-day chart.
  const [dateFilter, setDateFilter] = useState<string>('');

  const openCategoryInHisab = useCallback((categoryName: string, typeName: string = 'all') => {
    setCategoryFilter(categoryName || 'all');
    setTypeFilter(typeName || 'all');
    setDateFilter('');
    setFilterTrigger(Date.now());
    setActiveTab('hisab');
  }, []);

  /** Opens the Hisab page showing one day's entries, optionally of one type (expense, income…). */
  const openDayInHisab = useCallback((dateISO: string, typeName: string = 'all') => {
    setCategoryFilter('all');
    setTypeFilter(typeName || 'all');
    setDateFilter(dateISO);
    setFilterTrigger(Date.now());
    setActiveTab('hisab');
  }, []);

  const isTabReady = useCallback((_tab: Tab) => {
    return loaded;
  }, [loaded]);

  const showToast = useCallback((config: ToastConfig) => {
    setToast(config);
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const withActionLoader = useCallback((_message: string, action: () => void | Promise<void>, toastOnComplete?: ToastConfig) => {
    try {
      const result = action();
      if (result instanceof Promise) {
        result
          .then(() => {
            if (toastOnComplete) {
              showToast(toastOnComplete);
            }
          })
          .catch((err) => {
            console.warn('ActionLoader async error:', err);
          });
      } else {
        if (toastOnComplete) {
          showToast(toastOnComplete);
        }
      }
    } catch (err) {
      console.warn('ActionLoader error:', err);
    }
  }, [showToast]);

  const markIdDeleted = useCallback((collectionName: CloudArrayKey, id: string) => {
    if (!id) return;
    deletedIdsRef.current.add(id);
    syncedRef.current.items[collectionName].delete(id);
    const trimmed = Array.from(deletedIdsRef.current).slice(-1000);
    AsyncStorage.setItem(DELETED_IDS_STORAGE_KEY, JSON.stringify(trimmed)).catch(() => undefined);

    if (canUseCloudSync() && !localOnly && networkOnline && user && !user.isAnonymous && dataOwnerRef.current === user.uid) {
      deleteFromCloud(collectionName, id).catch(() => undefined);
    }
  }, [localOnly, networkOnline, user]);

  const syncItemToCloud = useCallback((collectionName: CloudArrayKey, item: { id: string; [key: string]: any }) => {
    if (!item?.id) return;
    deletedIdsRef.current.delete(item.id);
    if (canUseCloudSync() && !localOnly && networkOnline && user && !user.isAnonymous && dataOwnerRef.current === user.uid) {
      saveToCloud(collectionName, item.id, item).catch(err => console.warn('Cloud save failed:', collectionName, err?.code || err?.message || err));
    }
  }, [localOnly, networkOnline, user]);

  // Cloud data arrives through live listeners, so pull-to-refresh only flushes local edits and
  // reports where things stand; it never reloads storage over newer in-memory state.
  const onRefresh = useCallback(async () => {
    const signedIn = !localOnly && user && !user.isAnonymous;
    if (!signedIn) {
      showToast({ title: 'Saved on this phone', message: 'Sign in to back up and sync your records.', type: 'info' });
      return;
    }
    if (!networkOnline) {
      showToast({ title: "You're offline", message: 'Changes are saved and will sync when you reconnect.', type: 'info' });
      return;
    }
    setIsRefreshing(true);
    try {
      if (canUseCloudSync() && cloudHydrated) {
        setSyncStatus('Syncing');
        await syncStateToCloud(state, syncedRef.current, deletedIdsRef.current);
      }
      setSyncStatus('Cloud Synced');
      showToast({ title: 'Up to date', message: 'Your records sync automatically.', type: 'success' });
    } catch {
      setSyncStatus('Local');
      showToast({ title: 'Sync paused', message: 'Changes are saved on this phone and will retry automatically.', type: 'warning' });
    } finally {
      setIsRefreshing(false);
    }
  }, [localOnly, networkOnline, user, state, cloudHydrated, showToast]);

  const handleSetLocalOnly = useCallback((val: boolean) => {
    setLocalOnly(val);
    if (val) {
      AsyncStorage.setItem(LOCAL_ONLY_KEY, 'true').catch(() => undefined);
    } else {
      AsyncStorage.removeItem(LOCAL_ONLY_KEY).catch(() => undefined);
    }
  }, []);

  const readOwnerState = useCallback(async (owner: string) => {
    const [saved, secrets] = await Promise.all([
      readState(scopedStorageKey(STORAGE_KEY, owner), LOCAL_PART_KEYS),
      // The PIN hash and personal API key are kept in the device keystore, not in this plain record.
      loadStateSecrets(owner),
    ]);
    const stored = saved ? { ...saved, ...secrets } : Object.keys(secrets).length ? secrets : null;
    const nextState = normalizeAppLock(removeDummyDataFromState(migrateState(stored)));
    if (deletedIdsRef.current.size > 0) {
      cloudArrayCollections.forEach(([, stateKey]) => {
        if (Array.isArray((nextState as any)[stateKey])) {
          (nextState as any)[stateKey] = (nextState as any)[stateKey].filter(
            (item: any) => !item?.id || !deletedIdsRef.current.has(item.id)
          );
        }
      });
    }
    return nextState;
  }, []);

  useEffect(() => {
    Promise.all([
      AsyncStorage.getItem(STORAGE_KEY),
      AsyncStorage.getItem(oldStorageKey),
      AsyncStorage.getItem(LOCAL_ONLY_KEY),
      AsyncStorage.getItem('dailyhisab.notifications.read.v1'),
      AsyncStorage.getItem('dailyhisab.notifications.dismissed.v1'),
      AsyncStorage.getItem(DELETED_IDS_STORAGE_KEY),
      AsyncStorage.getItem(CACHED_USER_KEY),
    ])
      .then(async ([raw, oldRaw, localOnlyRaw, readRaw, dismissedRaw, deletedRaw, cachedUserRaw]) => {
        let cachedUser: any = null;
        if (cachedUserRaw) {
          try {
            cachedUser = JSON.parse(cachedUserRaw);
            if (cachedUser?.uid) {
              setUser(cachedUser);
              setActiveCloudUid(cachedUser.uid);
            }
          } catch {}
        }
        if (deletedRaw) {
          try {
            const arr = JSON.parse(deletedRaw);
            if (Array.isArray(arr)) {
              deletedIdsRef.current = new Set(arr);
            }
          } catch {}
        }
        const owner: string | null = cachedUser?.uid || (localOnlyRaw === 'true' ? LOCAL_DATA_OWNER : null);
        await claimLegacyData(owner, raw || oldRaw).catch(() => undefined);
        const nextState = owner ? await readOwnerState(owner).catch(() => defaultState) : defaultState;
        dataOwnerRef.current = owner;
        setDataOwner(owner);
        setState(nextState);

        const hasActiveSession = localOnlyRaw === 'true' || !!(cachedUser && cachedUser.uid);
        if (nextState.pinEnabled && hasActiveSession) {
          setIsLocked(true);
        } else {
          setIsLocked(false);
        }
        if (localOnlyRaw === 'true') {
          setLocalOnly(true);
        }

        // Calculate initial dynamic notification count
        try {
          const readIds = readRaw ? JSON.parse(readRaw) : {};
          const dismissedIds = dismissedRaw ? JSON.parse(dismissedRaw) : {};
          let unread = 0;
          (nextState.loans || []).forEach(l => {
            const id = `loan-emi-${l.id}`;
            if (isLoanActive(l) && l.monthlyEmi > 0 && !dismissedIds[id] && !readIds[id]) unread++;
          });
          (nextState.debts || []).forEach(d => {
            const id = `debt-${d.type || 'lent'}-${d.id}`;
            const rem = Number(d.amount || 0) - Number(d.settledAmount || 0);
            if (d.status !== 'settled' && rem > 0 && !dismissedIds[id] && !readIds[id]) unread++;
          });
          setUnreadNotifCount(unread);
        } catch {
          setUnreadNotifCount(0);
        }
      })
      .finally(() => setLoaded(true));
  }, []);

  const asyncStorageTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Saves an account's records, with its secrets split off into secure storage. */
  const writeOwnerState = useCallback(async (owner: string, data: HisabState) => {
    try {
      const plain = await splitStateSecrets(owner, data);
      await writeState(scopedStorageKey(STORAGE_KEY, owner), plain, LOCAL_PART_KEYS);
    } catch {
      // Storage is full or unavailable; the next change retries.
    }
  }, []);

  useEffect(() => {
    if (!loaded || !dataOwner) return;
    if (asyncStorageTimerRef.current) clearTimeout(asyncStorageTimerRef.current);
    asyncStorageTimerRef.current = setTimeout(() => {
      // After touches and animations finish, so saving never competes with a scroll or tap.
      whenIdle(() => writeOwnerState(dataOwner, state));
    }, 400);

    return () => {
      if (asyncStorageTimerRef.current) clearTimeout(asyncStorageTimerRef.current);
    };
  }, [loaded, dataOwner, state]);

  /** Saves the current account's records and loads the next account's (or a blank slate). */
  const switchDataOwner = useCallback(async (owner: string | null) => {
    const previous = dataOwnerRef.current;
    if (previous === owner) return;
    dataOwnerRef.current = owner;
    const current = appStateSnapshotRef.current.state;
    if (previous) {
      await writeOwnerState(previous, current);
    }
    const next = owner
      ? await readOwnerState(owner).catch(() => defaultState)
      : { ...defaultState, theme: current.theme };
    // A newer switch started while this one was reading storage.
    if (dataOwnerRef.current !== owner) return;
    setState(next);
    setDataOwner(owner);
  }, [readOwnerState]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = setTimeout(() => {
      setAuthReady(true);
    }, 3000); // safety fallback only if Firebase hangs
    const unsubscribe = onAuthChange(nextUser => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      setFirebaseUid(nextUser && !nextUser.isAnonymous ? nextUser.uid : null);
      if (nextUser && !nextUser.isAnonymous) {
        setUser(nextUser);
        setActiveCloudUid(nextUser.uid);
        AsyncStorage.setItem(CACHED_USER_KEY, JSON.stringify({
          uid: nextUser.uid,
          email: nextUser.email,
          displayName: nextUser.displayName,
          photoURL: nextUser.photoURL,
          isAnonymous: false,
        })).catch(() => undefined);
        handleSetLocalOnly(false);
      }
      setAuthReady(true);
    });
    return () => {
      if (timer) clearTimeout(timer);
      unsubscribe();
    };
  }, [handleSetLocalOnly]);

  useEffect(() => {
    if (loaded && firebaseUid) switchDataOwner(firebaseUid);
  }, [loaded, firebaseUid, switchDataOwner]);

  // Read through a ref so the AppState listener is registered once instead of on every state change.
  const appStateSnapshotRef = useRef({ state, localOnly, networkOnline, user });
  appStateSnapshotRef.current = { state, localOnly, networkOnline, user };

  useEffect(() => {
    let backgroundedAt = 0;
    const subscription = AppState.addEventListener('change', nextAppState => {
      const { state: latest, localOnly: isLocalOnly, networkOnline: isOnline, user: currentUser } = appStateSnapshotRef.current;
      if (nextAppState === 'background' && !backgroundedAt) backgroundedAt = Date.now();
      // Only a real trip to the background locks; iOS 'inactive' (Control Centre, system prompts) should not.
      if (nextAppState === 'active' && backgroundedAt) {
        const awayMs = Date.now() - backgroundedAt;
        backgroundedAt = 0;
        const hasSession = isLocalOnly || (currentUser && !currentUser.isAnonymous);
        if (latest.pinEnabled && hasSession && shouldRelockAfter(awayMs)) {
          setIsLocked(true);
        }
      } else if (nextAppState === 'background' || nextAppState === 'inactive') {
        if (canUseCloudSync() && hydratedRef.current && !isLocalOnly && isOnline && currentUser && !currentUser.isAnonymous) {
          syncStateToCloud(latest, syncedRef.current, deletedIdsRef.current).catch(() => undefined);
        }
      }
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    GoogleSignin.configure({
      webClientId: ACTIVE_ENV.GOOGLE_WEB_CLIENT_ID,
      iosClientId: ACTIVE_ENV.GOOGLE_IOS_CLIENT_ID,
      offlineAccess: false,
      forceCodeForRefreshToken: false,
      profileImageSize: 160,
    });
  }, []);

  useEffect(() => {
    const isConnectionActive = (c: any) => c.isConnected !== false && c.type !== 'none' && c.type !== 'unknown';

    const updateNetworkStatus = (isOnline: boolean) => {
      setNetworkOnline(isOnline);
      if (!isOnline) {
        setSyncStatus('Local');
      } else {
        setCloudNetworkEnabled(true).catch(() => undefined);
      }
    };

    NetInfo.fetch()
      .then(connection => updateNetworkStatus(isConnectionActive(connection)))
      .catch(() => undefined);

    return NetInfo.addEventListener(connection => {
      updateNetworkStatus(isConnectionActive(connection));
    });
  }, []);

  // Snapshots from the 9 collections arrive separately; applying them in one state update keeps
  // a launch or login to a single re-render instead of one per collection.
  const pendingCloudRef = useRef<{
    arrays: Partial<Record<CloudArrayKey, { items: any[]; fromServer: boolean }>>;
    budgets?: Record<string, number>;
  }>({ arrays: {} });
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flushCloudUpdates = useCallback(() => {
    flushTimerRef.current = null;
    const pending = pendingCloudRef.current;
    pendingCloudRef.current = { arrays: {} };
    // Bookkeeping happens here, outside the state updater, which React may run more than once.
    const removedByKey: Partial<Record<CloudArrayKey, Set<string>>> = {};
    cloudArrayCollections.forEach(([, stateKey]) => {
      const update = pending.arrays[stateKey];
      if (!update) return;
      const known = syncedRef.current.items[stateKey];
      const cloudIds = new Set(update.items.map(item => item?.id));
      // A record this phone saw in the cloud that the server no longer has was deleted on
      // another device. Cached snapshots can be partial, so only the server's word counts.
      if (update.fromServer) {
        const removed = new Set(Array.from(known.keys()).filter(id => !cloudIds.has(id)));
        removed.forEach(id => known.delete(id));
        if (removed.size) removedByKey[stateKey] = removed;
      }
      // Cloud objects are what the server holds, so they count as synced as-is.
      update.items.forEach(item => item?.id && known.set(item.id, item));
    });
    setState(current => {
      let next = current;
      cloudArrayCollections.forEach(([, stateKey]) => {
        const update = pending.arrays[stateKey];
        if (!update) return;
        const removed = removedByKey[stateKey];
        const currentArray: any[] = (next as any)[stateKey] || [];
        const remaining = removed ? currentArray.filter(item => !removed.has(item?.id)) : currentArray;
        const mergedRaw = mergeById(remaining, update.items, deletedIdsRef.current);
        const merged = stateKey === 'transactions' ? recategorizeOthers(mergedRaw as Transaction[]) : mergedRaw;
        if (haveItemsChanged(currentArray, merged)) next = { ...next, [stateKey]: merged };
      });
      if (pending.budgets) next = { ...next, budgets: { ...next.budgets, ...pending.budgets } };
      return next === current ? current : removeDummyDataFromState(next);
    });
    if (pending.budgets) syncedRef.current.budgets = budgetsKey(pending.budgets);
  }, []);

  const queueCloudUpdate = useCallback((apply: (pending: typeof pendingCloudRef.current) => void, collectionName: string) => {
    apply(pendingCloudRef.current);
    hydratedCollectionsRef.current.add(collectionName);
    if (hydratedCollectionsRef.current.size === cloudArrayCollections.length + 1) {
      hydratedRef.current = true;
      setCloudHydrated(true);
    }
    if (!flushTimerRef.current) flushTimerRef.current = setTimeout(flushCloudUpdates, 60);
  }, [flushCloudUpdates]);

  const cloudUid = firebaseUid && user && !user.isAnonymous && firebaseUid === user.uid ? firebaseUid : null;
  // Cloud reads and writes wait until the records on screen belong to the signed-in account.
  const cloudOwnerReady = !!cloudUid && dataOwner === cloudUid;

  // Screens show placeholders instead of zeros until the first cloud snapshot lands; capped so a slow
  // network never hides local data for long.
  const waitingForCloud = loaded && !localOnly && networkOnline && !!cloudUid && !cloudHydrated;
  const [cloudWaitExpired, setCloudWaitExpired] = useState(false);
  useEffect(() => {
    setCloudWaitExpired(false);
    if (!waitingForCloud) return;
    const timer = setTimeout(() => setCloudWaitExpired(true), 6000);
    return () => clearTimeout(timer);
  }, [waitingForCloud]);
  const dataSettling = !loaded || (waitingForCloud && !cloudWaitExpired);

  useEffect(() => {
    // A different (or no) account starts from a clean slate: nothing is known to be in its cloud yet.
    syncedRef.current = emptySyncedItems();
    hydratedCollectionsRef.current = new Set();
    hydratedRef.current = false;
    setCloudHydrated(false);
  }, [cloudUid, dataOwner]);

  useEffect(() => {
    if (!loaded || localOnly || !networkOnline || !cloudOwnerReady) return;
    const unsubscribers = cloudArrayCollections.map(([cloudName, stateKey]) =>
      subscribeToCloudCollection<any>(cloudName, (items, { fromServer }) => {
        // Finish deletes made while offline: markIdDeleted could not reach the cloud at the time.
        items
          .filter(item => item?.id && (isDummyDataItem(item) || deletedIdsRef.current.has(item.id)))
          .forEach(item => deleteFromCloud(cloudName, item.id).catch(() => undefined));
        const cleanItems = removeDummyDataItems(items || []).filter(
          item => !item?.id || !deletedIdsRef.current.has(item.id)
        );
        queueCloudUpdate(pending => { pending.arrays[stateKey] = { items: cleanItems, fromServer }; }, cloudName);
      })
    );
    unsubscribers.push(subscribeToCloudCollection<any>('settings', items => {
      const budgetSettings = items.find(item => item.id === 'budgets' || item.categories);
      queueCloudUpdate(pending => {
        if (budgetSettings?.categories) pending.budgets = budgetSettings.categories;
      }, 'settings');
    }));
    return () => {
      unsubscribers.forEach(unsubscribe => unsubscribe());
      if (flushTimerRef.current) {
        clearTimeout(flushTimerRef.current);
        flushCloudUpdates();
      }
    };
  }, [loaded, localOnly, networkOnline, cloudOwnerReady, queueCloudUpdate, flushCloudUpdates]);

  useEffect(() => {
    if (!loaded || localOnly || !networkOnline || !cloudOwnerReady) {
      if (loaded && !networkOnline) setSyncStatus('Local');
      return;
    }
    if (!canUseCloudSync()) {
      setSyncStatus('Local');
      return;
    }
    if (!cloudHydrated) {
      setSyncStatus('Syncing');
      return;
    }

    const timer = setTimeout(() => {
      if (!hasUnsyncedChanges(state, syncedRef.current)) {
        setSyncStatus('Cloud Synced');
        return;
      }
      setSyncStatus('Syncing');
      syncStateToCloud(state, syncedRef.current, deletedIdsRef.current)
        .then(() => setSyncStatus('Cloud Synced'))
        .catch(() => setSyncStatus('Local'));
    }, 600);

    return () => clearTimeout(timer);
  }, [loaded, localOnly, networkOnline, cloudOwnerReady, cloudHydrated, state]);

  // ---- Backup queue ------------------------------------------------------------------------
  // Every record added or changed on this phone waits in a saved list until the cloud confirms it
  // has that exact version. Uploads start as soon as the cloud can be reached (they do not wait for
  // the cloud copy to finish loading), retry every 20 s, and survive closing the app, so a Wi-Fi
  // that cannot reach Google or a reinstall soon after can no longer lose entries silently.
  const pendingRef = useRef<Map<CloudArrayKey, Set<string>>>(new Map());
  const pendingOwnerRef = useRef<string | null>(null);
  const prevItemsRef = useRef<HisabState | null>(null);
  const flushingRef = useRef(false);
  const pendingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pendingBackupCount, setPendingBackupCount] = useState(0);

  const savePending = useCallback(() => {
    const owner = pendingOwnerRef.current;
    const saved: Record<string, string[]> = {};
    let count = 0;
    pendingRef.current.forEach((ids, key) => {
      if (ids.size) {
        saved[key] = Array.from(ids);
        count += ids.size;
      }
    });
    setPendingBackupCount(count);
    if (owner) AsyncStorage.setItem(`${PENDING_BACKUP_KEY}:${owner}`, JSON.stringify(saved)).catch(() => undefined);
    return count;
  }, []);

  /** Uploads what is waiting. Resolves to how many records still wait. */
  const flushPending = useCallback(async (): Promise<number> => {
    if (flushingRef.current) return -1;
    const { localOnly: isLocalOnly, networkOnline: isOnline, user: currentUser } = appStateSnapshotRef.current;
    const owner = pendingOwnerRef.current;
    if (!owner || isLocalOnly || !isOnline || !currentUser || currentUser.isAnonymous || currentUser.uid !== owner || dataOwnerRef.current !== owner) {
      return savePending();
    }
    setCloudNetworkEnabled(true).catch(() => undefined);
    flushingRef.current = true;
    try {
      for (const [cloudName, key] of cloudArrayCollections) {
        const waiting = pendingRef.current.get(key);
        if (!waiting?.size) continue;
        for (const id of Array.from(waiting)) {
          const find = () => ((appStateSnapshotRef.current.state[key] as { id: string }[]) || []).find(item => item?.id === id);
          const item = find();
          if (!item) {
            waiting.delete(id); // deleted since; the delete itself syncs through markIdDeleted
            continue;
          }
          const saved = await Promise.race([
            saveToCloud(cloudName, id, item as unknown as Record<string, unknown>).catch(err => {
              console.warn('Cloud backup failed:', cloudName, err?.code || err?.message || err);
              return false;
            }),
            new Promise<boolean>(resolve => setTimeout(() => resolve(false), 15000)),
          ]);
          // Only done if this exact version is still the latest (it may have been edited meanwhile).
          if (saved && find() === item) {
            waiting.delete(id);
            syncedRef.current.items[key].set(id, item as any);
          }
        }
      }
    } finally {
      flushingRef.current = false;
    }
    return savePending();
  }, [savePending]);

  const scheduleFlush = useCallback((ms: number) => {
    if (pendingTimerRef.current) clearTimeout(pendingTimerRef.current);
    pendingTimerRef.current = setTimeout(async () => {
      pendingTimerRef.current = null;
      const left = await flushPending();
      if (left > 0) scheduleFlush(20000);
    }, ms);
  }, [flushPending]);

  // Load this account's waiting list (saved on the phone) whenever the account changes.
  useEffect(() => {
    const owner = dataOwner && dataOwner !== LOCAL_DATA_OWNER ? dataOwner : null;
    pendingOwnerRef.current = owner;
    pendingRef.current = new Map();
    prevItemsRef.current = null;
    setPendingBackupCount(0);
    if (!owner) return;
    AsyncStorage.getItem(`${PENDING_BACKUP_KEY}:${owner}`)
      .then(raw => {
        if (pendingOwnerRef.current !== owner || !raw) return;
        const saved: Record<string, string[]> = JSON.parse(raw);
        Object.entries(saved).forEach(([key, ids]) => {
          const set = pendingRef.current.get(key as CloudArrayKey) || new Set<string>();
          (ids || []).forEach(id => set.add(id));
          pendingRef.current.set(key as CloudArrayKey, set);
        });
        if (savePending() > 0) scheduleFlush(1500);
      })
      .catch(() => undefined);
  }, [dataOwner, savePending, scheduleFlush]);

  // Records added or changed here (not ones that just arrived from the cloud) join the list.
  useEffect(() => {
    const owner = pendingOwnerRef.current;
    if (!loaded || !owner || dataOwner !== owner) {
      prevItemsRef.current = null;
      return;
    }
    const prev = prevItemsRef.current;
    prevItemsRef.current = state;
    if (!prev) return; // the first state for this account is what was stored, not a new change
    let added = false;
    cloudArrayCollections.forEach(([, key]) => {
      const before = prev[key] as { id: string }[];
      const now = state[key] as { id: string }[];
      if (before === now) return;
      const beforeById = new Map(before.map(item => [item?.id, item]));
      const known = syncedRef.current.items[key];
      now.forEach(item => {
        if (!item?.id || beforeById.get(item.id) === item || known.get(item.id) === (item as any)) return;
        let set = pendingRef.current.get(key);
        if (!set) pendingRef.current.set(key, (set = new Set()));
        if (!set.has(item.id)) {
          set.add(item.id);
          added = true;
        }
      });
    });
    if (added) {
      savePending();
      scheduleFlush(800);
    }
  }, [state, loaded, dataOwner, savePending, scheduleFlush]);

  // Try again as soon as the phone is back online or the account's cloud is ready.
  useEffect(() => {
    if (pendingBackupCount > 0 && networkOnline && cloudOwnerReady) scheduleFlush(1000);
  }, [pendingBackupCount, networkOnline, cloudOwnerReady, scheduleFlush]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', next => {
      if (next === 'active' && pendingRef.current.size) scheduleFlush(1000);
    });
    return () => {
      sub.remove();
      if (pendingTimerRef.current) clearTimeout(pendingTimerRef.current);
    };
  }, [scheduleFlush]);

  const backUpNow = useCallback(async () => {
    const { networkOnline: isOnline, user: currentUser, localOnly: isLocalOnly } = appStateSnapshotRef.current;
    if (isLocalOnly || !currentUser || currentUser.isAnonymous) {
      showToast({ title: 'Not signed in', message: 'Sign in to back up your records to the cloud.', type: 'info' });
      return;
    }
    if (!isOnline) {
      showToast({ title: "You're offline", message: 'Your records are saved on this phone and back up when you reconnect.', type: 'warning' });
      return;
    }
    showToast({ title: 'Backing up…', message: 'Sending your latest records to the cloud.', type: 'info', duration: 1500 });
    const left = await flushPending();
    if (left === 0) showToast({ title: 'All backed up ✓', message: 'Every record is safe in the cloud.', type: 'success' });
    else if (left > 0) {
      showToast({ title: 'Could not reach the cloud', message: `${left} ${left === 1 ? 'record is' : 'records are'} saved on this phone and will retry automatically. Try mobile data if your Wi-Fi blocks it.`, type: 'warning', duration: 4500 });
      scheduleFlush(20000);
    }
  }, [flushPending, scheduleFlush, showToast]);

  // One exact (paise) pass over the whole ledger; every total below is an O(1) lookup into it.
  // Card spends since each card's tracking date do not leave the bank until the bill is paid.
  const cardsSince = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of state.creditCards || []) if (c.duesSince) map[c.id] = c.duesSince;
    return map;
  }, [state.creditCards]);
  const ledger = useMemo(() => summariseLedger(state.transactions, cardsSince), [state.transactions, cardsSince]);
  /** What each card owes now: opening dues + spends since − refunds − bill payments. */
  const cardDuesMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of state.creditCards || []) map[c.id] = cardDues(c, state.transactions);
    return map;
  }, [state.creditCards, state.transactions]);
  const getCardDues = useCallback((cardId: string) => cardDuesMap[cardId] || 0, [cardDuesMap]);

  const txs = useMemo(() => {
    return state.transactions
      .filter(tx => tx.date.startsWith(currentMonth))
      .sort((a, b) => {
        const dateA = a.date || '';
        const dateB = b.date || '';
        if (dateB !== dateA) return dateA < dateB ? 1 : -1;
        return cmpStr(String(b.id || ''), String(a.id || ''));
      });
  }, [state.transactions, currentMonth]);

  const getCreditCardSpend = useCallback((cardId: string, monthYear = currentMonth) => {
    return monthSummary(ledger, monthYear).byCard[cardId] || 0;
  }, [ledger, currentMonth]);

  const metrics = useMemo(() => {
    const month = monthSummary(ledger, currentMonth).totals;
    const all = ledger.allTime;
    const allTimeBalance = netOf(all);
    const portfolio = sumBy(state.investments, i => i.currentValue);
    const goalsSaved = sumBy(state.savingsGoals, g => g.currentAmount);
    const activeLoans = state.loans.filter(isLoanActive);
    return {
      totalIncome: month.income,
      totalExpenses: month.expense,
      totalInvestments: month.investment,
      totalEmisPaid: month.emi,
      allTimeIncome: all.income,
      allTimeExpenses: all.expense,
      allTimeBalance,
      portfolio,
      goalsSaved,
      totalMoney: fromPaise(toPaise(allTimeBalance) + toPaise(portfolio) + toPaise(goalsSaved)),
      sip: sumBy(state.investments, i => i.monthlySip),
      emiDue: sumBy(activeLoans, l => l.monthlyEmi),
      outstanding: sumBy(activeLoans, l => l.remainingAmount),
      cardDue: sumBy(state.creditCards, c => cardDuesMap[c.id] || 0),
      net: netOf(month),
    };
  }, [ledger, currentMonth, state.investments, state.savingsGoals, state.loans, state.creditCards, cardDuesMap]);

  const monthlyInsights = useMemo<FinanceInsight[]>(() => {
    const insights: FinanceInsight[] = [];
    const categorySpend = categories
      .map(category => ({
        category,
        spent: monthSummary(ledger, currentMonth).expenseByCategory[category] || 0,
        limit: state.budgets[category] || 0,
      }))
      .filter(item => item.spent || item.limit);
    const highestCategory = [...categorySpend].sort((a, b) => b.spent - a.spent)[0];
    const overBudget = categorySpend.filter(item => item.limit > 0 && item.spent > item.limit);
    const nearBudget = categorySpend.filter(item => item.limit > 0 && item.spent <= item.limit && item.spent / item.limit >= 0.8);
    const salaryPending = state.salary.some(record => record.monthYear === currentMonth && record.status === 'pending');

    if (metrics.totalIncome <= 0) {
      insights.push({ severity: 'warning', title: 'Income missing', detail: 'Add salary or income for this month to calculate exact available balance.' });
    } else if (metrics.net >= metrics.totalIncome * 0.2) {
      insights.push({ severity: 'good', title: 'Healthy savings', detail: `${money(metrics.net, state.currency)} is still available after recorded spending.` });
    } else {
      insights.push({ severity: 'warning', title: 'Low monthly buffer', detail: `Only ${money(metrics.net, state.currency)} remains in this cycle.` });
    }

    if (overBudget.length) {
      insights.push({ severity: 'danger', title: 'Budget exceeded', detail: `${overBudget.map(item => item.category).slice(0, 3).join(', ')} crossed the monthly limit.` });
    } else if (nearBudget.length) {
      insights.push({ severity: 'warning', title: 'Budget watch', detail: `${nearBudget.map(item => item.category).slice(0, 3).join(', ')} is above 80% of limit.` });
    } else if (categorySpend.some(item => item.limit > 0)) {
      insights.push({ severity: 'good', title: 'Budgets calm', detail: 'Recorded spending is within configured category limits.' });
    } else if (categorySpend.length) {
      insights.push({ severity: 'info', title: 'No budgets set', detail: 'Set monthly category limits in Settings to get budget alerts.' });
    }

    if (highestCategory?.spent) {
      insights.push({ severity: 'info', title: 'Top spend area', detail: `${highestCategory.category} is highest this month at ${money(highestCategory.spent, state.currency)}.` });
    }

    if (metrics.cardDue > 0) {
      insights.push({ severity: metrics.cardDue > metrics.totalIncome * 0.35 ? 'danger' : 'info', title: 'Card due', detail: `Credit card due/outstanding is ${money(metrics.cardDue, state.currency)}.` });
    }

    if (salaryPending) {
      insights.push({ severity: 'warning', title: 'Salary pending', detail: 'One salary record is still pending for this month.' });
    }

    if (!insights.length) {
      insights.push({ severity: 'info', title: 'Add entries', detail: 'Record income, expenses and budgets to unlock monthly insights.' });
    }

    return insights;
  }, [categories, currentMonth, ledger, metrics, state.budgets, state.currency, state.salary, txs]);

  const billCalendarEvents = useMemo<BillCalendarEvent[]>(() => {
    return state.loans
      .filter(loan => isLoanActive(loan) && loan.monthlyEmi > 0)
      .map(loan => ({
        id: loan.id,
        // Day 29-31 EMIs fall on the month's last day in shorter months.
        date: `${currentMonth}-${String(Math.min(loan.emiDay, new Date(Number(currentMonth.slice(0, 4)), Number(currentMonth.slice(5, 7)), 0).getDate())).padStart(2, '0')}`,
        title: `EMI - ${loan.name}`,
        amount: loan.monthlyEmi,
        type: 'emi' as const,
        status: txs.some(tx => tx.title === `EMI - ${loan.name}` || (tx.category === 'EMI' && tx.title.toLowerCase().includes(loan.name.toLowerCase())))
          ? ('paid' as const)
          : ('due' as const),
      }))
      .filter(event => event.amount > 0)
      .sort((a, b) => cmpStr(a.date, b.date));
  }, [currentMonth, state.loans, txs]);

  function patch(patchValue: Partial<HisabState> | ((current: HisabState) => Partial<HisabState>)) {
    setState(current => {
      const resolved = typeof patchValue === 'function' ? patchValue(current) : patchValue;
      return { ...current, ...resolved };
    });
  }

  function addTransactions(items: Transaction[], toastMsg?: string) {
    if (!items || items.length === 0) return;
    const normalizedItems = items.map(it => ({
      ...it,
      id: it.id || uid(),
      date: normalizeDateToISO(it.date),
    }));
    normalizedItems.forEach(it => {
      if (it?.id) {
        deletedIdsRef.current.delete(it.id);
        syncItemToCloud('transactions', it);
      }
    });
    setState(current => ({
      ...current,
      transactions: [...normalizedItems, ...current.transactions],
    }));
    showToast({
      title: 'Added Successfully',
      message: toastMsg || `${normalizedItems.length} hisab ${normalizedItems.length > 1 ? 'entries' : 'entry'} added`,
      type: 'success',
      duration: 1500,
    });
  }

  function removeTransaction(id: string) {
    if (!id) return;
    const tx = state.transactions.find(t => t.id === id);
    // An entry made for an udhar, loan, investment, salary or goal updates that record too.
    const linked = tx ? recordUpdateForEntry(state, tx, null, n => money(n, state.currency)) : null;
    const gone = new Set([id, ...(linked?.removeTxIds || [])]);
    gone.forEach(txId => markIdDeleted('transactions', txId));
    linked?.deleted.forEach(d => markIdDeleted(d.collection, d.id));
    setState(current => ({
      ...current,
      ...(linked?.patch || {}),
      transactions: current.transactions.filter(t => !gone.has(t.id)),
    }));
    showToast({
      title: 'Deleted',
      message: linked?.message ? `Hisab entry removed. ${linked.message}` : 'Hisab entry removed',
      type: 'danger',
      duration: linked?.message ? 2800 : 1500,
    });
  }

  function editTransaction(tx: Transaction) {
    setManual({
      title: tx.title,
      amount: String(tx.amount),
      category: tx.category,
      type: tx.type,
      paymentMethod: tx.paymentMethod,
      cardId: tx.linkedCreditCardId || '',
      date: normalizeDateToISO(tx.date),
      notes: tx.notes || '',
      emiBought: false,
      emiMonths: '',
    });
    setForm(current => ({ ...current, editingTxId: tx.id }));
    openTab('hisab');
    showToast({
      title: 'Editing Entry',
      message: `Loaded "${tx.title}" for editing`,
      type: 'info',
      duration: 1500,
    });
  }

  /**
   * Entries that name an investment (FD, RD, SIP, PPF...) are investments, whatever the parser
   * guessed, so they come out of the balance; each also adds to (or creates) its holding.
   */
  function asInvestmentEntries(entries: Transaction[]): Transaction[] {
    return entries.map(tx => (detectInvestmentKind(tx.title) ? { ...tx, type: 'investment' as TxType, category: 'Investment' } : tx));
  }

  /** Investment entries add to (or create) their holding, and are linked to it. `extras` go on holdings created here (rate, tenure). */
  function recordHoldings(entries: Transaction[], extras: Partial<Investment> = {}) {
    const investing = entries.filter(tx => tx.type === 'investment' && !tx.link);
    if (!investing.length) return;
    const notes: string[] = [];
    patch(current => {
      let investments = current.investments;
      const links = new Map<string, string>();
      for (const tx of investing) {
        const change = holdingChangeForEntry(tx, investments);
        if (!change) continue;
        if ('addToId' in change) {
          links.set(tx.id, change.addToId);
          const month = (tx.date || today()).slice(0, 7);
          investments = investments.map(i => (i.id === change.addToId
            ? { ...i, totalInvested: (i.totalInvested || 0) + change.amount, currentValue: (i.currentValue || 0) + change.amount, lastPaidMonth: month }
            : i));
          const name = investments.find(i => i.id === change.addToId)?.name;
          if (name) notes.push(`added to ${name}`);
        } else {
          const id = uid();
          investments = [{ id, ...change.create, ...extras }, ...investments];
          links.set(tx.id, id);
          notes.push(`${change.create.name} added to Investments`);
        }
      }
      return {
        investments,
        transactions: current.transactions.map(t => (links.has(t.id) ? { ...t, link: { kind: 'investment' as const, id: links.get(t.id)! } } : t)),
      };
    });
    // patch runs the updater synchronously with React's batching, so the notes are known next tick
    setTimeout(() => {
      if (notes.length) showToast({ title: 'Investment recorded', message: notes.join(' · '), type: 'success', duration: 2500 });
    }, 1700);
  }

  function saveSmartEntry(overrideText?: string) {
    const textToParse = (overrideText !== undefined ? overrideText : quickText).trim();
    if (!textToParse) return;
    const entries = parseHisab(textToParse);
    if (!entries.length) {
      Alert.alert('Add amount', 'Try: 350 petrol, 500 groceries via UPI, salary 45000, SIP 3000');
      return;
    }
    setQuickText('');
    const { entries: finalEntries, ask } = applyCardEntries(applySalaryEntries(applyEmiPurchases(applyDebtActions(asInvestmentEntries(applyBoxWithdrawals(entries))))));
    if (!finalEntries.length) return;
    addTransactions(finalEntries, `${finalEntries.length} hisab ${finalEntries.length > 1 ? 'entries' : 'entry'} saved`);
    recordHoldings(finalEntries);
    recordEmiPayments(finalEntries);
    if (ask.length) setTimeout(() => askWhichCard(ask), 400);
  }

  function saveManual(): boolean {
    const amount = numeric(manual.amount);
    if (!amount || !manual.title.trim()) {
      Alert.alert('Missing details', 'Add a title and amount.');
      return false;
    }
    const editId = form.editingTxId;
    const txDate = normalizeDateToISO(manual.date);
    const nextTx: Transaction = {
      id: editId || uid(),
      date: txDate,
      title: manual.title.trim(),
      amount,
      category: manual.category,
      type: manual.type,
      paymentMethod: manual.paymentMethod,
      notes: manual.notes?.trim() || undefined,
      linkedCreditCardId: manual.paymentMethod === 'Credit Card' ? manual.cardId : '',
    };
    if (!editId && nextTx.type === 'emi') {
      // Bought on EMI: an EMI plan in Loans & EMIs, nothing cut now.
      const purchase = manual.emiBought
        ? { tenureMonths: Math.round(numeric(manual.emiMonths)) || undefined }
        : detectEmiPurchase(`${nextTx.title} ${nextTx.notes || ''}`);
      if (purchase) {
        addEmiPlans([emiPlanFor(nextTx, purchase, uid())]);
        setManual({ ...manual, title: '', amount: '', cardId: '', date: today(), notes: '', emiBought: false, emiMonths: '' });
        return true;
      }
    }
    const carded = applyCardEntries([nextTx]);
    const savedTx = carded.entries[0] || nextTx;
    if (carded.ask.length) setTimeout(() => askWhichCard(carded.ask), 400);
    if (editId) {
      const before = state.transactions.find(t => t.id === editId);
      const linked = before && Number(before.amount) !== amount ? recordUpdateForEntry(state, before, amount, n => money(n, state.currency)) : null;
      if (linked?.error) {
        Alert.alert('Cannot change the amount', linked.error);
        return false;
      }
      if (linked) {
        if (linked.link) savedTx.link = linked.link;
        patch(linked.patch);
      }
      if (before?.link && !savedTx.link) savedTx.link = before.link;
      syncItemToCloud('transactions', savedTx);
      setState(current => ({
        ...current,
        transactions: current.transactions.map(tx =>
          tx.id === editId ? { ...tx, ...savedTx, id: tx.id } : tx
        ),
      }));
      setForm(current => ({ ...current, editingTxId: '' }));
      showToast({
        title: 'Updated',
        message: `Updated "${savedTx.title}"`,
        type: 'success',
        duration: 1500,
      });
    } else {
      addTransactions([savedTx], `${money(amount, state.currency)} ${savedTx.title} added`);
      recordHoldings([savedTx]);
      recordEmiPayments([savedTx]);
    }
    setManual({ ...manual, title: '', amount: '', cardId: '', date: today(), notes: '', emiBought: false, emiMonths: '' });
    return true;
  }

  function cancelManualEdit() {
    setForm(current => ({ ...current, editingTxId: '' }));
    setManual({ title: '', amount: '', category: 'Food', type: 'expense', paymentMethod: 'UPI', cardId: '', date: today(), notes: '', emiBought: false, emiMonths: '' });
  }

  async function startRecording() {
    if (!(state.groqKey || '').trim() && !isAiProxyAvailable()) {
      Alert.alert('Voice setup needed', 'Sign in to use voice entry, or save your own Groq API key in Settings.');
      openTab('budgets');
      return;
    }
    try {
      // Clear previous recording & parsed data
      setTranscribedText('');
      setVoiceParsedEntries([]);
      setRecordingDuration(0);

      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Microphone needed', 'Please allow microphone permission in device settings to use voice entry.');
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });

      if (recorderState.isRecording || audioRecorder.isRecording) {
        try {
          await audioRecorder.stop();
        } catch { }
      }

      try {
        await audioRecorder.prepareToRecordAsync();
      } catch (prepareErr: any) {
        const pMsg = String(prepareErr?.message || '');
        if (!pMsg.includes('already been prepared')) {
          console.warn('prepareToRecordAsync notice:', prepareErr);
        }
      }

      audioRecorder.record();

      // Start duration timer
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
      }
      recordingTimerRef.current = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);
    } catch (err: any) {
      console.warn('Failed to start audio recording:', err);
      Alert.alert('Recording error', err?.message || 'Could not start microphone recording. Check permissions.');
    }
  }

  async function stopRecording() {
    if (!recorderState.isRecording) return;
    try {
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }

      setIsTranscribing(true);

      // Protect against Android MediaRecorder stop failed if stopped too quickly (< 600ms)
      if (recorderState.durationMillis && recorderState.durationMillis < 700) {
        await new Promise(resolve => setTimeout(resolve, 700 - (recorderState.durationMillis || 0)));
      }

      const recordedUri = audioRecorder.uri;
      try {
        await audioRecorder.stop();
      } catch (stopErr) {
        console.warn('Audio recorder stop notice:', stopErr);
      }
      const finalUri = audioRecorder.uri || recordedUri;

      if (!finalUri) {
        throw new Error('Recording ended with no audio file. Please try speaking again.');
      }

      const text = await transcribeAudio(finalUri);
      if (!text || !text.trim()) {
        throw new Error('No speech detected in audio. Please speak clearly into the microphone.');
      }

      setTranscribedText(text);
      setQuickText(text);

      // Parse speech into structured transactions (using Groq AI or fast regex fallback)
      const parsed = await parseVoiceToTransactions(text);
      setVoiceParsedEntries(parsed);
      setVoiceModalOpen(true);

      showToast({
        title: 'Voice Recognized',
        message: `"${text.length > 40 ? text.slice(0, 40) + '...' : text}"`,
        type: 'info',
      });
    } catch (err: any) {
      console.warn('Voice transcription error:', err);
      const msg = err?.message || '';
      if (msg.includes('too short') || msg.includes('stop failed') || (recorderState.durationMillis && recorderState.durationMillis < 800)) {
        Alert.alert('Recording too short', 'Please speak for at least 1-2 seconds so your voice can be captured.');
      } else if (msg.includes('No speech detected')) {
        Alert.alert('No speech detected', 'No audible speech was recognized. Please check your microphone and try again.');
      } else if (msg.includes('401') || msg.includes('Unauthorized') || msg.includes('Invalid Groq')) {
        Alert.alert('Invalid Groq Key', 'Your Groq API key is invalid or unauthorized. Please verify it in Settings.');
      } else if (msg.includes('Network') || msg.includes('fetch')) {
        Alert.alert('Network Issue', 'Could not reach voice server. Check your internet connection or type your hisab.');
      } else {
        Alert.alert('Voice notice', msg || 'Could not transcribe audio. Try again or type entries.');
      }
    } finally {
      setIsTranscribing(false);
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }
    }
  }

  async function transcribeAudio(rawUri: string): Promise<string> {
    const model = ACTIVE_ENV.GROQ_STT_MODEL || 'whisper-large-v3-turbo';
    const prompt = 'Daily hisab expense, income, petrol, groceries, chai, tea, coffee, UPI, cash, rupees, ₹, salary, EMI, SIP, rent, doodh, sabzi, bazaar, fish, dinner, lunch';
    // A personal key goes straight to Groq; otherwise the server-side proxy holds the key.
    return transcribeAudioFile(rawUri, model, prompt, (state.groqKey || '').trim() || undefined);
  }

  async function parseVoiceToTransactions(text: string): Promise<Transaction[]> {
    const apiKey = (state.groqKey || '').trim();
    if (apiKey || isAiProxyAvailable()) {
      try {
        const prompt = `You are a financial hisab parser for an Indian daily expense tracking app.
Convert this voice text into a JSON object with a "transactions" array.
Voice text: "${text}"

Each item in "transactions" MUST have:
- "title": string (clean item name, e.g. "Petrol", "Groceries", "Chai", "Salary", "Netflix")
- "amount": number (positive numeric amount)
- "category": string ("Food", "Transport", "Bills", "Shopping", "Entertainment", "Health", "Investment", "Income", "EMI", or "Others"). Anything eaten or drunk is "Food": vegetables (peas, matar, potato, onion), fruits, groceries, meat, fish, eggs, dairy and khoya/mawa, snacks, sweets, drinking water, chowmein/noodles (any spelling: choumin, chaumin), a "plate" of anything (momo plate, half plate), drinks and meals. LIC, insurance and policy premiums are "Bills" (not Investment). Use "Others" only when no category fits.
- "type": string ("expense", "income", "investment", or "emi")
- "paymentMethod": string ("UPI", "Cash", "Credit Card", or "NetBanking")

Return ONLY valid JSON like: {"transactions": [{"title": "Petrol", "amount": 500, "category": "Transport", "type": "expense", "paymentMethod": "UPI"}]}`;

        const body = {
          // llama-3.3-70b-versatile was retired by Groq; low reasoning keeps the JSON from truncating
          model: 'openai/gpt-oss-20b',
          reasoning_effort: 'low',
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.1,
          max_tokens: 450,
          response_format: { type: 'json_object' },
        };
        let json: any = null;
        if (apiKey) {
          const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${apiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(body),
          });
          if (res.ok) json = await res.json();
        } else {
          const proxied = await groqChatViaProxy(body);
          if (proxied.ok) json = proxied.data;
        }

        if (json) {
          const content = json.choices?.[0]?.message?.content || '';
          const parsed = JSON.parse(content);
          const list = Array.isArray(parsed) ? parsed : parsed.transactions || parsed.items || parsed.entries || [];
          if (Array.isArray(list) && list.length > 0) {
            const valid = list.map((item: any) => ({
              id: uid(),
              title: String(item.title || 'Entry').trim(),
              amount: numeric(item.amount),
              category: resolveCategory(item.category, String(item.title || ''), text),
              type: (['expense', 'income', 'investment', 'emi'].includes(item.type) ? item.type : 'expense') as TxType,
              paymentMethod: (['UPI', 'Cash', 'Credit Card', 'NetBanking'].includes(item.paymentMethod) ? item.paymentMethod : 'UPI'),
              date: today(),
              notes: text,
            })).filter((tx: Transaction) => tx.amount > 0);
            if (valid.length > 0) return valid;
          }
        }
      } catch (err) {
        console.warn('Groq AI extraction notice, using regex parser:', err);
      }
    }
    // Fallback to local regex parser
    return parseHisab(text);
  }

  const confirmVoiceEntries = useCallback((entries: Transaction[]) => {
    if (!entries || entries.length === 0) return;
    const { entries: finalEntries, ask } = applyCardEntries(applySalaryEntries(applyEmiPurchases(applyDebtActions(asInvestmentEntries(applyBoxWithdrawals(entries))))));
    if (finalEntries.length) {
      const total = sumBy(finalEntries, tx => tx.amount);
      addTransactions(finalEntries, `Added ${finalEntries.length} ${finalEntries.length === 1 ? 'entry' : 'entries'} (${money(total, state.currency)})`);
      recordHoldings(finalEntries);
      recordEmiPayments(finalEntries);
      if (ask.length) setTimeout(() => askWhichCard(ask), 400);
    }
    setVoiceModalOpen(false);
    setTranscribedText('');
    setVoiceParsedEntries([]);
    setRecordingDuration(0);
    setQuickText('');
  }, [addTransactions, state.currency]);

  const editVoiceInHisab = useCallback((text: string) => {
    setQuickText(text);
    setVoiceModalOpen(false);
    setTranscribedText('');
    setVoiceParsedEntries([]);
    setRecordingDuration(0);
    setActiveTab('hisab');
  }, []);

  const resetVoiceState = useCallback(() => {
    setTranscribedText('');
    setVoiceParsedEntries([]);
    setRecordingDuration(0);
  }, []);

  const handleVoiceSuggestion = useCallback(async (text: string) => {
    setTranscribedText(text);
    setIsTranscribing(true);
    try {
      const parsed = await parseVoiceToTransactions(text);
      setVoiceParsedEntries(parsed);
    } catch {
      const fallback = parseHisab(text);
      if (fallback && fallback.length > 0) {
        setVoiceParsedEntries(fallback);
      }
    } finally {
      setIsTranscribing(false);
    }
  }, [state.groqKey]);

  function addDebt(payload?: {
    personName: string;
    type?: 'lent' | 'borrowed';
    amount: number | string;
    dueDate?: string;
    notes?: string;
    interestRate?: number;
  }) {
    const personName = (payload?.personName || form.debtPerson || '').trim();
    const amount = numeric(payload?.amount || form.debtAmount);
    if (!personName || !amount) {
      Alert.alert('Missing Details', 'Please enter a valid person name and amount.');
      return;
    }
    const debtType: DebtType = (payload?.type || (form.debtType as DebtType) || 'lent');
    const txId = uid();
    const debt: DebtRecord = {
      id: uid(),
      txId,
      payments: [],
      personName,
      type: debtType,
      amount,
      settledAmount: 0,
      date: today(),
      dueDate: payload?.dueDate || form.debtDueDate || form.debtDue || '',
      notes: payload?.notes || form.debtNotes || '',
      status: 'pending',
      ...(payload?.interestRate ? { interestRate: payload.interestRate } : {}),
    };
    const txType: TxType = debt.type === 'lent' ? 'expense' : 'income';
    withActionLoader('Saving udhar...', () => {
      patch(current => ({
        debts: [debt, ...current.debts],
        transactions: [
          {
            id: txId,
            date: today(),
            title: debtTxTitle(debt),
            amount,
            category: 'Others',
            type: txType,
            paymentMethod: 'Cash',
            link: { kind: 'debt', id: debt.id },
          },
          ...current.transactions,
        ],
      }));
    }, {
      title: 'Udhar Recorded',
      message: `${debt.type === 'lent' ? 'Lent' : 'Borrowed'} ${money(amount, state.currency)} with ${debt.personName}`,
      type: 'success',
    });
    setForm(current => ({ ...current, debtPerson: '', debtAmount: '', debtNotes: '', debtDue: '', debtDueDate: '', debtType: '' }));
  }

  /** Records a full or partial repayment, with its own ledger entry. */
  function settleDebt(id: string, amount: number, details?: { date?: string; note?: string }) {
    const debt = state.debts.find(d => d.id === id);
    const value = Math.round(numeric(amount) * 100) / 100;
    if (!debt || !(value > 0)) return;
    const remaining = Math.max(0, debt.amount - (debt.settledAmount || 0));
    const paid = Math.min(value, remaining);
    if (!(paid > 0)) return;
    const date = details?.date || today();
    const txId = uid();
    const payment: DebtPayment = { id: uid(), date, amount: paid, note: details?.note?.trim() || undefined, txId };
    const txType: TxType = debt.type === 'lent' ? 'income' : 'expense';
    patch(current => ({
      debts: current.debts.map(d => (d.id === id ? withDebtTotals({ ...d, payments: [...debtPayments(d), payment] }) : d)),
      transactions: [
        {
          id: txId,
          date,
          title: `${debt.type === 'lent' ? 'Received from' : 'Paid back'} ${debt.personName}`,
          amount: paid,
          category: 'Others',
          type: txType,
          paymentMethod: 'UPI',
          notes: payment.note,
          link: { kind: 'debtPayment', id: debt.id, sub: payment.id },
        },
        ...current.transactions,
      ],
    }));
    const left = remaining - paid;
    showToast({
      title: left > 0 ? 'Payment recorded' : 'Fully settled',
      message: left > 0
        ? `${money(paid, state.currency)} from ${debt.personName}. ${money(left, state.currency)} still pending.`
        : `${debt.personName}'s udhar is fully settled.`,
      type: 'success',
    });
  }

  /** Edits a record; the original ledger entry is updated to match. */
  function updateDebt(id: string, changes: DebtEdit) {
    const debt = state.debts.find(d => d.id === id);
    if (!debt) return;
    const personName = changes.personName?.trim() || debt.personName;
    const amount = changes.amount !== undefined ? numeric(changes.amount) : debt.amount;
    if (!personName || !(amount > 0)) {
      Alert.alert('Missing Details', 'Please enter a valid person name and amount.');
      return;
    }
    const alreadyPaid = debt.settledAmount || 0;
    if (amount < alreadyPaid) {
      Alert.alert(
        'Amount too low',
        `${money(alreadyPaid, state.currency)} has already been paid back. Delete a payment first if it was added by mistake.`
      );
      return;
    }
    const next = withDebtTotals({
      ...debt,
      personName,
      amount,
      type: changes.type || debt.type,
      dueDate: changes.dueDate ?? debt.dueDate,
      notes: changes.notes ?? debt.notes,
      interestRate: changes.interestRate !== undefined ? changes.interestRate || undefined : debt.interestRate,
    });
    const linkedTxId = debt.txId || findLegacyDebtTx(debt, state.transactions)?.id;
    patch(current => ({
      debts: current.debts.map(d => (d.id === id ? { ...next, txId: linkedTxId || d.txId } : d)),
      transactions: linkedTxId
        ? current.transactions.map(tx =>
            tx.id === linkedTxId
              ? { ...tx, title: debtTxTitle(next), amount, type: next.type === 'lent' ? 'expense' : 'income' }
              : tx
          )
        : current.transactions,
    }));
    showToast({ title: 'Udhar updated', message: `${personName} · ${money(amount, state.currency)}`, type: 'success' });
  }

  /** Undoes a repayment added by mistake, along with its ledger entry. */
  function removeDebtPayment(debtId: string, paymentId: string) {
    const debt = state.debts.find(d => d.id === debtId);
    const payment = debt ? debtPayments(debt).find(p => p.id === paymentId) : undefined;
    if (!debt || !payment) return;
    if (payment.txId) markIdDeleted('transactions', payment.txId);
    patch(current => ({
      debts: current.debts.map(d =>
        d.id === debtId ? withDebtTotals({ ...d, payments: debtPayments(d).filter(p => p.id !== paymentId) }) : d
      ),
      transactions: payment.txId ? current.transactions.filter(tx => tx.id !== payment.txId) : current.transactions,
    }));
    showToast({ title: 'Payment removed', message: `${money(payment.amount, state.currency)} removed from ${debt.personName}`, type: 'danger', duration: 1800 });
  }

  /**
   * Deleting a record that made entries in Daily Hisab asks whether to remove them too: remove them
   * when the record was a mistake (the balance is put back), keep them when the money really moved.
   */
  function confirmRecordRemoval(kind: RecordKind, collection: 'debts' | 'loans' | 'investments' | 'salary' | 'savingsGoals', record: { id: string }, label: string) {
    const entries = entriesOfRecord(kind, record, state.transactions);
    const remove = (withEntries: boolean) => {
      markIdDeleted(collection, record.id);
      const gone = new Set(withEntries ? entries.map(t => t.id) : []);
      gone.forEach(id => markIdDeleted('transactions', id));
      setState(current => ({
        ...current,
        [collection]: (current[collection] as { id: string }[]).filter(r => r.id !== record.id),
        transactions: gone.size ? current.transactions.filter(t => !gone.has(t.id)) : current.transactions,
      }));
      showToast({
        title: 'Deleted',
        message: gone.size ? `${label} and its ${gone.size} ${gone.size === 1 ? 'entry' : 'entries'} removed` : `${label} removed`,
        type: 'danger',
        duration: 1800,
      });
    };
    if (!entries.length) {
      Alert.alert(`Delete ${label}?`, 'This cannot be undone.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => remove(false) },
      ]);
      return;
    }
    const effect = netOf(summariseLedger(entries, cardsSince).allTime);
    const balance = effect > 0
      ? `your balance goes down by ${money(effect, state.currency)}`
      : effect < 0 ? `your balance goes up by ${money(-effect, state.currency)}` : 'your balance stays the same';
    Alert.alert(
      `Delete ${label}?`,
      `It has ${entries.length} ${entries.length === 1 ? 'entry' : 'entries'} in Daily Hisab. If it was added by mistake, remove them too (${balance}). If the money really moved, keep them.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Keep entries', onPress: () => remove(false) },
        { text: 'Remove entries', style: 'destructive', onPress: () => remove(true) },
      ],
    );
  }

  function removeDebt(id: string) {
    const debt = state.debts.find(d => d.id === id);
    if (debt) confirmRecordRemoval('debt', 'debts', debt, `udhar with ${debt.personName}`);
  }

  /**
   * Adds a holding. With deductNow (the default for a new amount), the amount invested is also
   * recorded as an investment entry today, so it comes out of the month's money and the balance.
   */
  function addInvestment(customPayload?: Partial<Investment> & { deductNow?: boolean }) {
    const name = customPayload?.name || form.invName;
    const totalInvested = customPayload ? (customPayload.totalInvested || 0) : numeric(form.invInvested || form.invCurrent);
    const currentValue = customPayload ? (customPayload.currentValue || totalInvested) : numeric(form.invCurrent || form.invInvested);
    const monthlySip = customPayload ? (customPayload.monthlySip || 0) : numeric(form.invSip);
    if (!name) return;
    const inv: Investment = {
      id: uid(),
      name,
      category: (customPayload?.category || form.invCategory) || 'Mutual Fund',
      type: (customPayload?.type || form.invType) || 'SIP',
      monthlySip,
      totalInvested,
      currentValue,
      platform: (customPayload?.platform !== undefined ? customPayload.platform : form.invPlatform) || '',
      status: ((customPayload?.status || form.invStatus) as 'active' | 'completed' | 'matured') || 'active',
      startDate: customPayload?.startDate || today(),
      ...(customPayload?.interestRate ? { interestRate: customPayload.interestRate } : {}),
      ...(customPayload?.tenureMonths ? { tenureMonths: customPayload.tenureMonths } : {}),
      ...(customPayload?.targetAmount ? { targetAmount: customPayload.targetAmount } : {}),
    };
    // A savings box holds exactly what was put in: no SIP, no interest, value = money inside.
    if (isSavingsBox(inv)) {
      inv.monthlySip = 0;
      inv.currentValue = inv.totalInvested;
      inv.type = 'Savings';
    }
    const deduct = customPayload?.deductNow !== false && totalInvested > 0;
    if (deduct && monthlySip > 0) inv.lastPaidMonth = today().slice(0, 7);
    const short = inv.category.match(/\((FD|RD)\)/)?.[1] || (inv.type === 'SIP' ? 'SIP' : 'Investment');
    const entry: Transaction | null = deduct
      ? { id: uid(), date: today(), title: `${short} - ${inv.name}`, amount: totalInvested, category: 'Investment', type: 'investment', paymentMethod: 'NetBanking', notes: 'Paid when the investment was added', link: { kind: 'investment', id: inv.id } }
      : null;
    if (entry) {
      deletedIdsRef.current.delete(entry.id);
      syncItemToCloud('transactions', entry);
    }
    patch(current => ({
      investments: [inv, ...current.investments],
      ...(entry ? { transactions: [entry, ...current.transactions] } : {}),
    }));
    setForm(current => ({ ...current, invName: '', invCurrent: '', invInvested: '', invSip: '', invType: '', invCategory: '', invPlatform: '' }));
    showToast({
      title: 'Investment Added',
      message: entry ? `${inv.name} added · ${money(totalInvested, state.currency)} taken from your balance` : `${inv.name} added to portfolio`,
      type: 'success',
    });
  }

  /** Puts money into a savings box: cut from the balance, linked to the box. */
  function addToBox(inv: Investment, amount: number) {
    const value = Math.round(numeric(amount) * 100) / 100;
    if (!(value > 0)) return;
    const entry: Transaction = { id: uid(), date: today(), title: `Put in ${inv.name}`, amount: value, category: 'Investment', type: 'investment', paymentMethod: 'Cash', link: { kind: 'investment', id: inv.id } };
    syncItemToCloud('transactions', entry);
    patch(current => ({
      investments: current.investments.map(i => (i.id === inv.id ? { ...i, totalInvested: (i.totalInvested || 0) + value, currentValue: (i.currentValue || 0) + value } : i)),
      transactions: [entry, ...current.transactions],
    }));
    const now = (inv.currentValue || 0) + value;
    showToast({
      title: 'Saved in the box',
      message: `${money(value, state.currency)} put in ${inv.name} · now ${money(now, state.currency)}${inv.targetAmount ? ` of ${money(inv.targetAmount, state.currency)}` : ''}`,
      type: 'success',
    });
  }

  /** Takes money out of a savings box: back into the balance, linked to the box. */
  function takeFromBox(inv: Investment, amount: number) {
    const inside = inv.currentValue || 0;
    const value = Math.min(inside, Math.round(numeric(amount) * 100) / 100);
    if (!(value > 0)) {
      Alert.alert('Box is empty', `There is nothing in ${inv.name} to take out.`);
      return;
    }
    const entry: Transaction = { id: uid(), date: today(), title: `Taken from ${inv.name}`, amount: value, category: SAVINGS_BOX_CATEGORY, type: 'income', paymentMethod: 'Cash', link: { kind: 'investment', id: inv.id } };
    syncItemToCloud('transactions', entry);
    patch(current => ({
      investments: current.investments.map(i => (i.id === inv.id ? { ...i, totalInvested: Math.max(0, (i.totalInvested || 0) - value), currentValue: Math.max(0, (i.currentValue || 0) - value) } : i)),
      transactions: [entry, ...current.transactions],
    }));
    showToast({ title: 'Taken out', message: `${money(value, state.currency)} back in your balance · ${money(inside - value, state.currency)} left in ${inv.name}`, type: 'success' });
  }

  /**
   * Money taken out of a savings box in Quick add / voice ("gullak se 500 nikala", "took 500 from
   * savings box") goes back into the balance and comes off the box.
   */
  function applyBoxWithdrawals(entries: Transaction[]): Transaction[] {
    const boxes = state.investments.filter(isSavingsBox);
    if (!boxes.length) return entries;
    const useNotes = entries.length === 1;
    const rest: Transaction[] = [];
    for (const tx of entries) {
      const text = useNotes ? tx.notes || tx.title : tx.title;
      if (!isBoxWithdrawal(text)) {
        rest.push(tx);
        continue;
      }
      const lower = text.toLowerCase();
      const box = boxes.find(b => b.name.toLowerCase().split(/\s+/).some(w => w.length > 2 && !['box', 'savings', 'saving'].includes(w) && lower.includes(w))) || boxes[0];
      takeFromBox(box, tx.amount);
    }
    return rest;
  }

  function paySip(inv: Investment) {
    const amount = inv.monthlySip || 0;
    if (!amount) return Alert.alert('SIP amount missing', 'Add a monthly SIP amount first.');
    const thisMonth = currentMonth || today().slice(0, 7);
    patch(current => ({
      investments: current.investments.map(item => item.id === inv.id ? { ...item, totalInvested: (item.totalInvested || 0) + amount, currentValue: (item.currentValue || 0) + amount, lastPaidMonth: thisMonth } : item),
      transactions: [{ id: uid(), date: today(), title: `${inv.category === RD_CATEGORY ? 'RD' : 'SIP'} - ${inv.name}`, amount, category: 'Investment', type: 'investment', paymentMethod: 'Auto-Debit', link: { kind: 'investment', id: inv.id } }, ...current.transactions],
    }));
    showToast({
      title: inv.category === RD_CATEGORY ? 'RD deposit recorded' : 'SIP Recorded',
      message: `${inv.category === RD_CATEGORY ? 'RD deposit' : 'SIP installment'} of ${money(amount, state.currency)} logged for ${thisMonth}`,
      type: 'success',
    });
  }

  function removeInvestment(id: string) {
    const inv = state.investments.find(i => i.id === id);
    if (inv) confirmRecordRemoval('investment', 'investments', inv, inv.name);
  }


  /**
   * Adds a loan. With creditToBalance, the loan amount received is recorded today as income (for a
   * personal loan paid into your account); a home or car loan paid to the seller leaves it off.
   */
  function addLoan(customPayload?: Partial<Loan> & { creditToBalance?: boolean }) {
    const name = customPayload?.name || form.loanName;
    const remaining = customPayload ? (customPayload.remainingAmount || 0) : numeric(form.loanRemaining);
    const principal = customPayload ? (customPayload.totalPrincipal || remaining) : Math.max(numeric(form.loanPrincipal || form.loanRemaining), remaining);
    if (!name || !remaining) return;
    const newLoan: Loan = {
      id: uid(),
      name,
      lender: (customPayload?.lender !== undefined ? customPayload.lender : form.loanLender) || '',
      totalPrincipal: principal,
      remainingAmount: remaining,
      monthlyEmi: customPayload?.monthlyEmi !== undefined ? customPayload.monthlyEmi : numeric(form.loanEmi),
      interestRate: customPayload?.interestRate !== undefined ? customPayload.interestRate : numeric(form.loanRate),
      emiDay: clampDay(customPayload?.emiDay !== undefined ? customPayload.emiDay : numeric(form.loanDay || 5)),
      status: 'Active',
      ...(customPayload?.tenureMonths ? { tenureMonths: customPayload.tenureMonths } : {}),
      startDate: customPayload?.startDate || today(),
    };
    const credit = customPayload?.creditToBalance
      ? { id: uid(), date: today(), title: `Loan received - ${name}`, amount: principal, category: 'Income', type: 'income' as TxType, paymentMethod: 'NetBanking', notes: 'Loan amount paid into my account', link: { kind: 'loan' as const, id: newLoan.id } }
      : null;
    if (credit) {
      deletedIdsRef.current.delete(credit.id);
      syncItemToCloud('transactions', credit);
    }
    patch(current => ({
      loans: [newLoan, ...current.loans],
      ...(credit ? { transactions: [credit, ...current.transactions] } : {}),
    }));
    setForm(current => ({ ...current, loanName: '', loanLender: '', loanRemaining: '', loanPrincipal: '', loanEmi: '', loanRate: '', loanDay: '' }));
    showToast({
      title: 'Loan Added',
      message: `${name} saved with ${money(newLoan.monthlyEmi, state.currency)} EMI`,
      type: 'success',
    });
  }

  /** What an EMI of `amount` does to a loan: with a rate, only the principal part reduces the balance. */
  function emiEffect(loan: Loan, amount: number) {
    const rate = Number(loan.interestRate) || 0;
    const split = rate > 0 ? emiSplit(loan.remainingAmount, rate, amount) : { interest: 0, principal: Math.min(loan.remainingAmount, amount) };
    const remaining = Math.max(0, loan.remainingAmount - split.principal);
    return { split, remaining, paidOff: remaining <= 0 };
  }

  function payEmi(loan: Loan) {
    const rate = Number(loan.interestRate) || 0;
    const balanceWithInterest = loan.remainingAmount + (rate > 0 ? Math.round((loan.remainingAmount * rate) / 1200) : 0);
    const paid = Math.min(balanceWithInterest, loan.monthlyEmi || loan.remainingAmount);
    const { split, remaining, paidOff } = emiEffect(loan, paid);
    patch(current => ({
      loans: current.loans.map(l => l.id === loan.id ? { ...l, remainingAmount: remaining, status: paidOff ? 'Paid Off' : 'Active' } : l),
      transactions: [{ id: uid(), date: today(), title: `EMI - ${loan.name}`, amount: paid, category: 'EMI', type: 'emi', paymentMethod: 'Auto-Debit', link: { kind: 'loanEmi', id: loan.id, principal: split.principal }, notes: split.interest ? `Interest ${money(split.interest, state.currency)} · principal ${money(split.principal, state.currency)}` : undefined }, ...current.transactions],
    }));
    showToast({
      title: paidOff ? 'Loan paid off 🎉' : 'EMI Paid',
      message: split.interest
        ? `${money(paid, state.currency)} for ${loan.name}: ${money(split.interest, state.currency)} interest + ${money(split.principal, state.currency)} principal`
        : `Recorded ${money(paid, state.currency)} payment for ${loan.name}`,
      type: 'success',
    });
  }

  /**
   * Credit card spends and bill payments among new entries: a spend is linked to its card (it adds
   * to the card's dues and is not cut from the balance); a bill payment becomes a transfer to the
   * card (cut from the balance). A card named by its bank but not saved yet is added. Entries whose
   * card is not clear are returned in `ask`, to choose the card after saving.
   */
  function applyCardEntries(entries: Transaction[]): { entries: Transaction[]; ask: { id: string; kind: 'spend' | 'payment'; title: string }[] } {
    const res = resolveCardEntries(entries, state.creditCards || [], today(), uid);
    if (res.created.length) patch(current => ({ creditCards: [...res.created, ...(current.creditCards || [])] }));
    const spends = res.entries.filter(tx => tx.linkedCreditCardId && tx.type !== 'income' && tx.type !== 'transfer');
    if (spends.length) {
      const names = [...new Set(spends.map(tx => res.cards.find(c => c.id === tx.linkedCreditCardId)?.name).filter(Boolean))].join(', ');
      setTimeout(() => showToast({
        title: 'Added to card dues',
        message: `${money(sumBy(spends, tx => tx.amount), state.currency)} on ${names}: not cut from your balance until you pay the bill${res.created.length ? ' (card added in Loans & EMIs)' : ''}.`,
        type: 'info',
        duration: 3500,
      }), 1800);
    }
    return { entries: res.entries, ask: res.ask };
  }

  /**
   * Salary typed or spoken in Quick add ("salary 52000 tcs") is linked to the month's salary record:
   * it credits the pending one, or adds a credited record, so the Salary page shows it too.
   */
  function applySalaryEntries(entries: Transaction[]): Transaction[] {
    const useNotes = entries.length === 1;
    const created: SalaryRecord[] = [];
    const credited = new Map<string, Transaction>();
    const out = entries.map(tx => {
      if (tx.type !== 'income' || tx.link) return tx;
      // The whole typed line when there is one (the title is a copy of part of it).
      const line = parseSalaryLine(useNotes ? tx.notes || tx.title : tx.title, today());
      if (!line) return tx;
      const month = (tx.date || today()).slice(0, 7);
      const pending = state.salary.find(r => r.monthYear === month && r.status === 'pending' && !credited.has(r.id));
      if (pending) {
        credited.set(pending.id, tx);
        return { ...tx, link: { kind: 'salary' as const, id: pending.id } };
      }
      const record: SalaryRecord = {
        id: uid(), monthYear: month, company: line.company, grossAmount: line.gross || tx.amount,
        deductions: line.gross ? Math.max(0, line.gross - tx.amount) : 0, netAmount: tx.amount, receivedDate: tx.date || today(), status: 'credited',
      };
      created.push(record);
      return { ...tx, link: { kind: 'salary' as const, id: record.id } };
    });
    if (created.length || credited.size) {
      patch(current => ({
        salary: [
          ...created,
          ...current.salary.map(r => {
            const tx = credited.get(r.id);
            return tx ? { ...r, status: 'credited' as const, receivedDate: tx.date || today(), netAmount: tx.amount } : r;
          }),
        ],
      }));
    }
    return out;
  }

  /** Adds EMI plans for things bought on EMI: nothing is cut now, each EMI paid later is. */
  function addEmiPlans(plans: Loan[]) {
    if (!plans.length) return;
    patch(current => ({ loans: [...plans, ...current.loans] }));
    const p = plans[0];
    showToast({
      title: 'Added to Loans & EMIs',
      message: plans.length > 1
        ? `${plans.length} EMI plans added. Nothing is cut from your balance now.`
        : p.monthlyEmi
          ? `${p.name}: ${money(p.monthlyEmi, state.currency)}/month for ${p.tenureMonths} months. Nothing is cut now; each EMI is cut when you pay it.`
          : `${p.name} (${money(p.totalPrincipal, state.currency)}): nothing is cut now. Set its monthly EMI in Loans & EMIs.`,
      type: 'success',
      duration: 3500,
    });
  }

  /**
   * Things bought on EMI in Quick add / voice ("phone 30000 on emi 12 months") become EMI plans
   * instead of entries that cut the balance. Returns the other entries.
   */
  function applyEmiPurchases(entries: Transaction[]): Transaction[] {
    const useNotes = entries.length === 1;
    const plans: Loan[] = [];
    const rest = entries.filter(tx => {
      if (tx.type === 'income' || tx.type === 'investment' || tx.type === 'transfer') return true;
      const purchase = detectEmiPurchase(useNotes ? `${tx.title} ${tx.notes || ''}` : tx.title);
      if (!purchase) return true;
      plans.push(emiPlanFor(tx, purchase, uid()));
      return false;
    });
    addEmiPlans(plans);
    return rest;
  }

  /** Asks which card an entry belongs to, then links it (spend) or points the payment at it. */
  function askWhichCard(items: { id: string; kind: 'spend' | 'payment'; title: string }[]) {
    const cards = (state.creditCards || []).slice(0, 3);
    const next = items[0];
    if (!next || !cards.length) return;
    Alert.alert(
      next.kind === 'payment' ? 'Which card did you pay?' : 'Which card was it?',
      `"${next.title}"`,
      [
        ...cards.map(card => ({
          text: card.bank ? `${card.bank} ${card.name}`.slice(0, 24) : card.name,
          onPress: () => {
            patch(current => ({
              transactions: current.transactions.map(tx => (tx.id !== next.id
                ? tx
                : next.kind === 'payment'
                  ? { ...tx, cardPaymentFor: card.id, title: `Card payment - ${card.name}` }
                  : { ...tx, linkedCreditCardId: card.id })),
            }));
            askWhichCard(items.slice(1));
          },
        })),
        { text: 'Skip', style: 'cancel' as const, onPress: () => askWhichCard(items.slice(1)) },
      ],
    );
  }

  /** EMI entries typed or spoken in Quick add reduce the loan they pay. */
  function recordEmiPayments(entries: Transaction[]) {
    // An EMI charged to a credit card is part of the card's dues, not a loan payment from the bank.
    const emis = entries.filter(tx => tx.type === 'emi' && !tx.linkedCreditCardId);
    if (!emis.length) return;
    const notes: string[] = [];
    const links = new Map<string, Transaction['link']>();
    let loans = state.loans;
    for (const tx of emis) {
      const loan = loanForEmi(tx, loans);
      if (!loan) continue;
      const { split, remaining, paidOff } = emiEffect(loan, tx.amount);
      loans = loans.map(l => (l.id === loan.id ? { ...l, remainingAmount: remaining, status: paidOff ? 'Paid Off' : 'Active' } : l));
      links.set(tx.id, { kind: 'loanEmi', id: loan.id, principal: split.principal });
      notes.push(`${loan.name}: ${money(split.principal, state.currency)} off the loan, ${money(remaining, state.currency)} left`);
    }
    if (!notes.length) return;
    patch(current => ({
      loans,
      transactions: current.transactions.map(t => (links.has(t.id) ? { ...t, link: links.get(t.id) } : t)),
    }));
    links.forEach((_, txId) => {
      const t = state.transactions.find(x => x.id === txId) || emis.find(x => x.id === txId);
      if (t) syncItemToCloud('transactions', { ...t, link: links.get(txId) });
    });
    setTimeout(() => showToast({ title: 'EMI recorded', message: notes.join(' · '), type: 'success', duration: 3000 }), 1700);
  }

  /**
   * Udhar in Quick add / voice ("lent 2000 to Rahul", "amit se 1000 udhar liya", "rahul returned
   * 500") becomes an udhar record or a repayment of the open one, which also makes the ledger entry.
   * Returns the entries that were not udhar.
   */
  function applyDebtActions(entries: Transaction[]): Transaction[] {
    const rest: Transaction[] = [];
    for (const tx of entries) {
      const act = detectDebtAction(tx.notes || tx.title) ?? detectDebtAction(tx.title);
      if (!act) {
        rest.push(tx);
        continue;
      }
      if (act.action === 'lent' || act.action === 'borrowed') {
        addDebt({ personName: act.person, type: act.action, amount: tx.amount });
        continue;
      }
      const open = debtForRepayment(act, state.debts);
      if (open) {
        settleDebt(open.id, tx.amount);
        continue;
      }
      rest.push(tx);
    }
    return rest;
  }

  /** Asks the AI to read one line into JSON; null when it is not available or does not answer. */
  async function aiJson(prompt: string): Promise<any | null> {
    const apiKey = (state.groqKey || '').trim();
    if (!apiKey && !isAiProxyAvailable()) return null;
    const body = {
      model: 'openai/gpt-oss-20b',
      reasoning_effort: 'low',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.1,
      max_tokens: 400,
      response_format: { type: 'json_object' },
    };
    const call = async () => {
      if (apiKey) {
        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        return res.ok ? res.json() : null;
      }
      const proxied = await groqChatViaProxy(body);
      return proxied.ok ? proxied.data : null;
    };
    try {
      const json = await Promise.race([call(), new Promise<null>(resolve => setTimeout(() => resolve(null), 12000))]);
      const content = json?.choices?.[0]?.message?.content;
      return content ? JSON.parse(content) : null;
    } catch {
      return null;
    }
  }

  const LINE_HINTS: Record<QuickLineKind, string> = {
    debt: 'Try: "lent 2000 to Rahul", "Amit se 1000 udhar liya", "Rahul returned 500".',
    loan: 'Try: "home loan 5 lakh SBI 8.5% 5 years", "paid SBI loan EMI 12000".',
    investment: 'Try: "FD 50000 SBI 7% 1 year", "SIP 5000 monthly Axis Bluechip", "old FD 1 lakh HDFC".',
    salary: 'Try: "salary 52000 TCS", "salary 60000 gross 52000 net November", "salary 45000 pending".',
  };

  /**
   * One typed line on a page, read on the phone first and by the AI when that fails, then saved
   * through the same actions as the page's form, so its money shows in Daily Hisab and the balance.
   */
  async function addFromLine(kind: QuickLineKind, text: string): Promise<string | null> {
    const line = text.trim();
    if (!line) return LINE_HINTS[kind];
    const local = kind === 'debt' ? parseDebtLine(line)
      : kind === 'loan' ? parseLoanLine(line)
      : kind === 'investment' ? parseInvestmentLine(line)
      : parseSalaryLine(line, today());
    let parsed: any = local;
    if (!parsed) {
      const json = await aiJson(quickLinePrompt(kind, line, today()));
      parsed = kind === 'debt' ? normalizeDebtLine(json)
        : kind === 'loan' ? normalizeLoanLine(json)
        : kind === 'investment' ? normalizeInvestmentLine(json)
        : normalizeSalaryLine(json);
    }
    if (!parsed) return `Couldn't read that. ${LINE_HINTS[kind]}`;

    if (kind === 'debt') {
      if (parsed.action === 'lent' || parsed.action === 'borrowed') {
        addDebt({ personName: parsed.person, type: parsed.action, amount: parsed.amount, interestRate: parsed.interestRate });
        return null;
      }
      const open = debtForRepayment({ action: parsed.action, person: parsed.person }, state.debts);
      if (!open) return `No open udhar with ${parsed.person} to ${parsed.action === 'got_back' ? 'get back' : 'repay'}.`;
      settleDebt(open.id, parsed.amount);
      return null;
    }
    if (kind === 'loan') {
      if (parsed.action === 'emi_paid') {
        const tx: Transaction = { id: uid(), date: today(), title: `EMI - ${parsed.name}`, amount: parsed.amount, category: 'EMI', type: 'emi', paymentMethod: 'Auto-Debit', notes: `${parsed.lender} ${line}` };
        if (!loanForEmi(tx, state.loans)) return 'Which loan was this EMI for? Name it as saved here (e.g. "paid SBI loan EMI 12000").';
        addTransactions([tx], `EMI of ${money(parsed.amount, state.currency)} recorded`);
        recordEmiPayments([tx]);
        return null;
      }
      addLoan({
        name: parsed.name,
        lender: parsed.lender,
        totalPrincipal: parsed.amount,
        remainingAmount: parsed.amount,
        monthlyEmi: parsed.monthlyEmi,
        interestRate: parsed.interestRate,
        emiDay: clampDay(Number(today().slice(8, 10))),
        ...(parsed.tenureMonths ? { tenureMonths: parsed.tenureMonths } : {}),
        creditToBalance: parsed.credit,
      });
      return null;
    }
    if (kind === 'investment' && isBoxWithdrawal(line)) {
      // "take 500 from home box": money out of a savings box, back into the balance.
      const boxes = state.investments.filter(isSavingsBox);
      if (!boxes.length) return 'No savings box yet. Add one first, e.g. "home savings box 5000".';
      const lower = line.toLowerCase();
      const box = boxes.find(b => b.name.toLowerCase().split(/\s+/).some(w => w.length > 2 && !['box', 'savings', 'saving'].includes(w) && lower.includes(w))) || boxes[0];
      const amount = Number((line.match(/(\d[\d,]*(?:\.\d+)?)/)?.[1] || '0').replace(/,/g, ''));
      if (!(amount > 0)) return 'How much? e.g. "take 500 from home box".';
      takeFromBox(box, amount);
      return null;
    }
    if (kind === 'investment') {
      const extras: Partial<Investment> = {
        ...(parsed.interestRate ? { interestRate: parsed.interestRate } : {}),
        ...(parsed.tenureMonths ? { tenureMonths: parsed.tenureMonths } : {}),
        ...(parsed.targetAmount ? { targetAmount: parsed.targetAmount } : {}),
      };
      if (parsed.alreadyOwned) {
        const k = detectInvestmentKind(parsed.name);
        addInvestment({
          name: parsed.name,
          category: k?.category,
          type: k?.type,
          totalInvested: parsed.amount,
          currentValue: parsed.amount,
          monthlySip: k?.monthly ? parsed.amount : 0,
          ...extras,
          deductNow: false,
        });
        return null;
      }
      const tx: Transaction = { id: uid(), date: today(), title: parsed.name, amount: parsed.amount, category: 'Investment', type: 'investment', paymentMethod: 'NetBanking', notes: line };
      addTransactions([tx], `${parsed.name}: ${money(parsed.amount, state.currency)} taken from your balance`);
      recordHoldings([tx], extras);
      return null;
    }
    const month = parsed.month || currentMonth || today().slice(0, 7);
    const pending = parsed.status === 'credited' ? state.salary.find(r => r.monthYear === month && r.status === 'pending') : undefined;
    if (pending) {
      creditSalary({ ...pending, netAmount: parsed.net });
      return null;
    }
    addSalaryRecord({
      monthYear: month,
      company: parsed.company,
      grossAmount: parsed.gross || parsed.net,
      deductions: parsed.gross ? Math.max(0, parsed.gross - parsed.net) : 0,
      netAmount: parsed.net,
      status: parsed.status,
    });
    return null;
  }

  function removeLoan(id: string) {
    const loan = state.loans.find(l => l.id === id);
    if (loan) confirmRecordRemoval('loan', 'loans', loan, loan.name);
  }


  function addSalary(): boolean {
    const gross = numeric(form.salGross);
    const deductions = numeric(form.salDeduct);
    const net = numeric(form.salNet || gross - deductions);
    if (!net) {
      Alert.alert('Salary amount needed', 'Enter the gross salary or the net amount you received.');
      return false;
    }
    addSalaryRecord({
      monthYear: form.salMonth || currentMonth,
      company: form.salCompany || 'Company',
      grossAmount: gross,
      deductions,
      netAmount: net,
      status: (form.salStatus as 'credited' | 'pending') || 'credited',
    });
    setForm(current => ({ ...current, salCompany: '', salMonth: '', salGross: '', salDeduct: '', salNet: '', salStatus: '' }));
    return true;
  }

  function updateSalary(id: string): boolean {
    const rec = state.salary.find(r => r.id === id);
    if (!rec) return false;
    const gross = numeric(form.salGross);
    const deductions = numeric(form.salDeduct);
    const net = numeric(form.salNet || gross - deductions);
    if (!net) {
      Alert.alert('Salary amount needed', 'Enter the gross salary or the net amount you received.');
      return false;
    }
    const status = (form.salStatus as 'credited' | 'pending') || rec.status;
    const next: SalaryRecord = {
      ...rec,
      monthYear: form.salMonth || rec.monthYear,
      company: (form.salCompany || rec.company).trim(),
      grossAmount: gross || net,
      deductions,
      netAmount: net,
      status,
      receivedDate: status === 'credited' ? rec.receivedDate || today() : '',
    };
    const entries = entriesOfRecord('salary', rec, state.transactions);
    const title = `Salary - ${next.company}`;
    let transactions = state.transactions;
    if (status === 'credited' && entries.length) {
      // The income entry follows the record (the first one; a salary has one entry).
      const updated = { ...entries[0], amount: net, title, link: { kind: 'salary' as const, id } };
      syncItemToCloud('transactions', updated);
      transactions = transactions.map(t => (t.id === updated.id ? updated : t));
    } else if (status === 'credited') {
      const entry: Transaction = { id: uid(), date: next.receivedDate, title, amount: net, category: 'Income', type: 'income', paymentMethod: 'NetBanking', link: { kind: 'salary', id } };
      syncItemToCloud('transactions', entry);
      transactions = [entry, ...transactions];
    } else if (entries.length) {
      // Now pending: the money has not come in, so its entry goes.
      const gone = new Set(entries.map(t => t.id));
      gone.forEach(txId => markIdDeleted('transactions', txId));
      transactions = transactions.filter(t => !gone.has(t.id));
    }
    patch(current => ({
      salary: current.salary.map(r => (r.id === id ? next : r)),
      transactions: transactions === state.transactions ? current.transactions : transactions,
    }));
    setForm(current => ({ ...current, salCompany: '', salMonth: '', salGross: '', salDeduct: '', salNet: '', salStatus: '' }));
    showToast({ title: 'Salary updated', message: `${next.company} · ${money(net, state.currency)}${status === 'credited' ? '' : ' (pending)'}`, type: 'success' });
    return true;
  }

  /** Saves a salary record; a credited one also makes its income entry, linked to it. */
  function addSalaryRecord(input: Omit<SalaryRecord, 'id' | 'receivedDate'>) {
    const net = input.netAmount;
    const record: SalaryRecord = { ...input, id: uid(), receivedDate: input.status === 'credited' ? today() : '' };
    const entry: Transaction | null = record.status === 'credited'
      ? { id: uid(), date: today(), title: `Salary - ${record.company}`, amount: net, category: 'Income', type: 'income', paymentMethod: 'NetBanking', link: { kind: 'salary', id: record.id } }
      : null;
    if (entry) syncItemToCloud('transactions', entry);
    patch(current => ({
      salary: [record, ...current.salary],
      transactions: entry ? [entry, ...current.transactions] : current.transactions,
    }));
    showToast({
      title: record.status === 'credited' ? 'Salary Added' : 'Salary saved as pending',
      message: record.status === 'credited'
        ? `${record.company} salary of ${money(net, state.currency)} added to your balance`
        : `${record.company} salary of ${money(net, state.currency)} for ${record.monthYear}. Tap Credit when it arrives.`,
      type: 'success',
    });
  }

  function creditSalary(record: SalaryRecord) {
    if (record.status === 'credited') return;
    patch(current => ({
      salary: current.salary.map(item => item.id === record.id ? { ...item, status: 'credited', receivedDate: today(), netAmount: record.netAmount } : item),
      transactions: [{ id: uid(), date: today(), title: `Salary - ${record.company}`, amount: record.netAmount, category: 'Income', type: 'income', paymentMethod: 'NetBanking', link: { kind: 'salary', id: record.id } }, ...current.transactions],
    }));
    showToast({
      title: 'Salary Credited',
      message: `Credited ${money(record.netAmount, state.currency)} to ledger`,
      type: 'success',
    });
  }

  function removeSalary(id: string) {
    const rec = state.salary.find(r => r.id === id);
    if (rec) confirmRecordRemoval('salary', 'salary', rec, `${rec.company} salary for ${rec.monthYear}`);
  }


  function addRecurring() {
    const amount = numeric(form.recAmount);
    if (!form.recTitle || !amount) return;
    patch(current => ({
      recurringRules: [{
        id: uid(),
        title: form.recTitle,
        amount,
        category: form.recCategory || 'Bills',
        type: (form.recType as TxType) || 'expense',
        paymentMethod: form.recPay || 'Auto-Debit',
        frequency: (form.recFreq as Frequency) || 'monthly',
        dayOfMonth: clampDay(numeric(form.recDay || 1)),
        active: true,
        // New monthly rules add their entry by themselves on the due day; it can be turned off.
        autoAdd: ((form.recFreq as Frequency) || 'monthly') === 'monthly',
      }, ...current.recurringRules],
    }));
    setForm(current => ({ ...current, recTitle: '', recAmount: '', recDay: '', recCategory: '', recType: '', recPay: '', recFreq: '' }));
    showToast({
      title: 'Recurring Rule Added',
      message: `"${form.recTitle}" set to repeat monthly`,
      type: 'success',
    });
  }

  function generateRecurringForMonth() {
    const existing = new Set(state.transactions.map(t => `${t.title}-${t.date}-${t.amount}`));
    const generated = state.recurringRules
      .filter(rule => rule.active)
      .map(rule => {
        const date = `${currentMonth}-${String(rule.dayOfMonth).padStart(2, '0')}`;
        return { id: uid(), date, title: rule.title, amount: rule.amount, category: rule.category, type: rule.type, paymentMethod: rule.paymentMethod, notes: 'Generated recurring entry' };
      })
      .filter(tx => !existing.has(`${tx.title}-${tx.date}-${tx.amount}`));
    if (!generated.length) return Alert.alert('Planner', 'No new recurring entries for this month.');
    addTransactions(generated, `${generated.length} recurring entries generated`);
  }

  function toggleRecurring(id: string) {
    const rule = state.recurringRules.find(r => r.id === id);
    patch(current => ({ recurringRules: current.recurringRules.map(r => r.id === id ? { ...r, active: !r.active } : r) }));
    showToast({
      title: rule?.active ? 'Rule Paused' : 'Rule Resumed',
      message: `"${rule?.title}" is now ${rule?.active ? 'paused' : 'active'}`,
      type: 'info',
    });
  }

  function toggleRecurringAutoAdd(id: string) {
    const rule = state.recurringRules.find(r => r.id === id);
    if (!rule) return;
    const autoAdd = !rule.autoAdd;
    // Turned on after this month's due day, the entry is added right away, unless an entry with
    // the same title and amount is already in this month's hisab.
    patch(current => ({ recurringRules: current.recurringRules.map(r => (r.id === id ? { ...r, autoAdd } : r)) }));
    showToast({
      title: autoAdd ? 'Auto-add on' : 'Auto-add off',
      message: autoAdd
        ? `"${rule.title}" will be added to your hisab on day ${rule.dayOfMonth} every month`
        : `"${rule.title}" will no longer be added by itself`,
      type: 'info',
    });
  }

  function removeRecurring(id: string) {
    if (!id) return;
    markIdDeleted('recurringRules', id);
    setState(current => ({
      ...current,
      recurringRules: current.recurringRules.filter(rule => rule.id !== id),
    }));
    showToast({
      title: 'Deleted',
      message: 'Recurring rule removed',
      type: 'danger',
      duration: 1500,
    });
  }

  function addCreditCard() {
    const limit = numeric(form.cardLimit);
    if (!form.cardName || !limit) return;
    patch(current => ({
      creditCards: [{
        id: uid(),
        name: form.cardName,
        bank: form.cardBank || '',
        limit,
        statementDay: clampDay(numeric(form.cardStatement) || defaultBillDays(`${form.cardBank} ${form.cardName}`).statementDay),
        dueDay: clampDay(numeric(form.cardDue) || defaultBillDays(form.cardBank).dueDay),
        // What the bank shows as due today already includes earlier spends.
        currentOutstanding: numeric(form.cardOutstanding),
        duesSince: today(),
        billCycleSet: true,
      }, ...current.creditCards],
    }));
    setForm(current => ({ ...current, cardName: '', cardBank: '', cardLimit: '', cardOutstanding: '', cardStatement: '', cardDue: '' }));
    showToast({
      title: 'Card Saved',
      message: `Credit card "${form.cardName}" added`,
      type: 'success',
    });
  }

  /**
   * Pays a card bill from the bank: a transfer, so the bank balance and the card's dues go down
   * together and the spending is not counted a second time. Without an amount, pays all dues.
   */
  function recordCardPayment(card: CreditCard, amountArg?: number) {
    const dues = cardDuesMap[card.id] || 0;
    const amount = Math.round((amountArg ?? dues) * 100) / 100;
    if (!(amount > 0)) return Alert.alert('No card due', 'Nothing is due on this card right now.');
    const entry: Transaction = { id: uid(), date: today(), title: `Card payment - ${card.name}`, amount, category: 'Card Payment', type: 'transfer', paymentMethod: 'NetBanking', cardPaymentFor: card.id };
    deletedIdsRef.current.delete(entry.id);
    syncItemToCloud('transactions', entry);
    patch(current => ({ transactions: [entry, ...current.transactions] }));
    const left = Math.max(0, dues - amount);
    showToast({
      title: 'Card payment recorded',
      message: `${money(amount, state.currency)} paid to ${card.name}${left > 0 ? ` · ${money(left, state.currency)} still due` : ' · nothing due'}`,
      type: 'success',
    });
  }

  function removeCreditCard(id: string) {
    if (!id) return;
    // Unpaid spends on a card are not cut from the balance yet; without the card they would be.
    const due = cardDuesMap[id] || 0;
    if (due > 0) {
      Alert.alert('Card still has dues', `${money(due, state.currency)} is still due on this card. Pay the bill first (Loans & EMIs → Pay bill), then delete the card.`);
      return;
    }
    markIdDeleted('creditCards', id);
    setState(current => ({
      ...current,
      creditCards: current.creditCards.filter(card => card.id !== id),
    }));
    showToast({
      title: 'Deleted',
      message: 'Credit card removed',
      type: 'danger',
      duration: 1500,
    });
  }

  function addGoal() {
    const targetAmount = numeric(form.goalTarget);
    if (!form.goalName || !targetAmount) return;
    const currentAmount = Math.min(targetAmount, numeric(form.goalCurrent));
    patch(current => ({
      savingsGoals: [{
        id: uid(),
        name: form.goalName,
        targetAmount,
        currentAmount,
        targetDate: form.goalDate || '',
        monthlyContribution: numeric(form.goalMonthly),
        status: currentAmount >= targetAmount ? 'completed' : 'active',
      }, ...current.savingsGoals],
    }));
    setForm(current => ({ ...current, goalName: '', goalTarget: '', goalCurrent: '', goalMonthly: '', goalDate: '' }));
    showToast({
      title: 'Goal Created',
      message: `Savings goal "${form.goalName}" created`,
      type: 'success',
    });
  }

  function contributeGoal(goal: SavingsGoal) {
    const amount = goal.monthlyContribution || Math.max(1, Math.round(goal.targetAmount * 0.05));
    const currentAmount = Math.min(goal.targetAmount, goal.currentAmount + amount);
    patch(current => ({
      savingsGoals: current.savingsGoals.map(g => g.id === goal.id ? { ...g, currentAmount, status: currentAmount >= g.targetAmount ? 'completed' : 'active' } : g),
      transactions: [{ id: uid(), date: today(), title: `Goal contribution - ${goal.name}`, amount, category: 'Investment', type: 'investment', paymentMethod: 'UPI', link: { kind: 'goal', id: goal.id } }, ...current.transactions],
    }));
    showToast({
      title: 'Contributed',
      message: `Added ${money(amount, state.currency)} to ${goal.name}`,
      type: 'success',
    });
  }

  function removeGoal(id: string) {
    const goal = state.savingsGoals.find(g => g.id === id);
    if (goal) confirmRecordRemoval('goal', 'savingsGoals', goal, `goal "${goal.name}"`);
  }

  function buildBackup() {
    // The share sheet can send this anywhere, so the lock PIN and personal API key stay behind.
    const { securityPin: _pin, groqKey: _groqKey, ...exportable } = state;
    const text = JSON.stringify(exportable, null, 2);
    setBackupText(text);
    Share.share({ title: 'Daily Hisab Backup', message: text }).catch(() => undefined);
  }

  function importBackup() {
    try {
      const next = migrateState(JSON.parse(importText));
      // Keep this phone's own lock and keys; a backup must not replace or remove them.
      setState(current => ({
        ...next,
        pinEnabled: current.pinEnabled,
        securityPin: current.securityPin,
        pinNeedsUpdate: current.pinNeedsUpdate,
        biometricEnabled: current.biometricEnabled,
        groqKey: current.groqKey || next.groqKey,
      }));
      setImportText('');
      showToast({
        title: 'Restored',
        message: 'Backup restored on this mobile app',
        type: 'success',
      });
    } catch {
      Alert.alert('Import failed', 'Paste a valid Daily Hisab JSON backup.');
    }
  }

  function shareTransactionsCsv() {
    const rows = [
      ['Date', 'Description', 'Category', 'Payment Method', 'Type', 'Amount', 'Notes'],
      ...txs.map(tx => [tx.date, tx.title, tx.category, tx.paymentMethod, tx.type, tx.amount, tx.notes || '']),
    ];
    const message = rows.map(row => row.map(csvCell).join(',')).join('\n');
    Share.share({ title: `Daily Hisab CSV ${currentMonth}`, message }).catch(() => undefined);
  }

  function shareMerchantReport() {
    const byMerchant = txs.reduce<Record<string, { count: number; amount: number; category: string }>>((acc, tx) => {
      const key = tx.title.trim() || tx.category;
      const current = acc[key] || { count: 0, amount: 0, category: tx.category };
      acc[key] = { count: current.count + 1, amount: current.amount + tx.amount, category: tx.category };
      return acc;
    }, {});
    const rows = [
      ['Merchant/Title', 'Category', 'Transactions', 'Amount'],
      ...Object.entries(byMerchant)
        .sort((a, b) => b[1].amount - a[1].amount)
        .map(([title, item]) => [title, item.category, item.count, item.amount]),
    ];
    Share.share({ title: `Merchant Report ${currentMonth}`, message: rows.map(row => row.map(csvCell).join(',')).join('\n') }).catch(() => undefined);
  }

  function shareYearlyReport() {
    const year = currentMonth.slice(0, 4);
    const rows = Array.from({ length: 12 }, (_, index) => {
      const month = `${year}-${String(index + 1).padStart(2, '0')}`;
      const t = monthSummary(ledger, month).totals;
      return [month, t.income, t.expense, t.investment, t.emi, netOf(t)];
    });
    const message = [['Month', 'Income', 'Expense', 'Investment', 'EMI', 'Balance'], ...rows]
      .map(row => row.map(csvCell).join(','))
      .join('\n');
    Share.share({ title: `Wellth Hisab Yearly Report ${year}`, message }).catch(() => undefined);
  }

  function addSplitExpense() {
    const amount = numeric(form.splitAmount);
    const people = String(form.splitPeople || '').split(',').map((person: string) => person.trim()).filter(Boolean);
    const title = String(form.splitTitle || '').trim();
    if (!title || !amount || !people.length) return Alert.alert('Split details missing', 'Add title, amount and people.');
    // Shares add up exactly to the bill; the payer's own share absorbs any extra paisa.
    const [, ...friendShares] = splitEvenly(amount, people.length + 1);
    const date = form.splitDate || today();
    const transaction: Transaction = {
      id: uid(),
      date,
      title,
      amount,
      category: form.splitCategory || 'Food',
      type: 'expense',
      paymentMethod: form.splitPayment || 'UPI',
      notes: `Split with ${people.join(', ')}`,
    };
    const debts: DebtRecord[] = people.map((person: string, index: number) => ({
      id: uid(),
      personName: person,
      type: 'lent',
      amount: friendShares[index],
      settledAmount: 0,
      date,
      notes: `Share for ${title}`,
      status: 'pending',
    }));
    patch(current => ({ transactions: [transaction, ...current.transactions], debts: [...debts, ...current.debts] }));
    setForm(current => ({ ...current, splitTitle: '', splitAmount: '', splitPeople: '', splitDate: '', splitCategory: '', splitPayment: '' }));
    showToast({
      title: 'Split Created',
      message: `Split of ${money(amount, state.currency)} saved with ${people.length} friends`,
      type: 'success',
    });
  }

  function setMonth(monthYear: string) {
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(monthYear)) setCurrentMonth(monthYear);
  }

  function shiftMonth(delta: number) {
    const [year, month] = currentMonth.split('-').map(Number);
    const date = new Date(year, month - 1 + delta, 1);
    setCurrentMonth(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`);
  }

  const openTab = useCallback((tab: Tab) => {
    setActiveTab(current => (current === tab ? current : tab));
  }, []);

  const openAuth = useCallback(() => {
    handleSetLocalOnly(false);
  }, [handleSetLocalOnly]);

  const toggleVoiceEntry = useCallback(() => {
    if (recorderState.isRecording) {
      stopRecording();
    } else {
      openTab('hisab');
      startRecording();
    }
  }, [openTab, recorderState.isRecording, startRecording, stopRecording]);

  function handleEmailAuth() {
    if (!authForm.email.trim() || !authForm.password) {
      setAuthError('Enter email and password.');
      return;
    }
    setAuthBusy(true);
    setAuthError('');
    const action = authMode === 'register'
      ? registerWithEmail(authForm.email, authForm.password, authForm.name)
      : loginWithEmail(authForm.email, authForm.password);
    action
      .then((loggedUser: any) => {
        showToast({
          title: authMode === 'register' ? 'Account Created' : 'Welcome Back!',
          message: authMode === 'register'
            ? 'Account registered successfully.'
            : `Signed in as ${loggedUser?.displayName || loggedUser?.email || authForm.email}`,
          type: 'success',
        });
      })
      .catch(err => setAuthError(cleanAuthError(err)))
      .finally(() => setAuthBusy(false));
  }

  function handleResetPassword() {
    if (!authForm.email.trim()) {
      setAuthError('Enter your email first.');
      return;
    }
    setAuthBusy(true);
    setAuthError('');
    resetPassword(authForm.email)
      .then(() => {
        showToast({
          title: 'Password Reset',
          message: `Reset email sent to ${authForm.email}`,
          type: 'success',
        });
        setAuthError('Password reset email sent.');
      })
      .catch(err => setAuthError(cleanAuthError(err)))
      .finally(() => setAuthBusy(false));
  }

  async function handleGoogleAuth() {
    Keyboard.dismiss();
    setAuthError('');
    if (!isGoogleSigninNativeAvailable()) {
      setAuthError(
        'Google Sign-In requires a native development build (npx expo run:android) and cannot run inside the Expo Go app. Please use Email/Password sign-in in Expo Go or run the native build.',
      );
      return;
    }
    if (Platform.OS === 'android' && !ACTIVE_ENV.GOOGLE_ANDROID_CLIENT_ID) {
      setAuthError(
        'Google sign-in needs the Android OAuth client in google-services.json for com.dailyhisab.mobile. Add this app SHA-1 in Firebase, download the new file, and rebuild.',
      );
      return;
    }
    setAuthBusy(true);
    try {
      if (Platform.OS === 'android') {
        await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      }
      await GoogleSignin.signOut().catch(() => undefined);
      // Google's own sign-in can also fail once on a slow Wi-Fi start (NETWORK_ERROR / code 7):
      // ask once more before showing an error.
      let response;
      try {
        response = await GoogleSignin.signIn();
      } catch (first) {
        const text = `${(first as any)?.code ?? ''} ${(first as any)?.message ?? ''}`;
        if (!/NETWORK_ERROR|\b7\b|network/i.test(text)) throw first;
        await new Promise(resolve => setTimeout(resolve, 1500));
        response = await GoogleSignin.signIn();
      }
      if (isCancelledResponse(response)) return;
      if (!isSuccessResponse(response) || !response.data.idToken) {
        setAuthError('Google did not return an ID token. Check Firebase Google provider setup.');
        return;
      }
      const loggedUser = await loginWithGoogleIdToken(response.data.idToken);
      showToast({
        title: 'Welcome Back!',
        message: `Signed in with Google as ${loggedUser?.displayName || loggedUser?.email || 'User'}`,
        type: 'success',
      });
    } catch (err) {
      // Shown in the debugger console: the exact code tells Google, Play Services and Firebase errors apart.
      console.warn('Google sign-in failed:', (err as any)?.code, (err as any)?.message);
      if (isErrorWithCode(err)) {
        if (err.code === statusCodes.SIGN_IN_CANCELLED || err.code === statusCodes.IN_PROGRESS) return;
        if (err.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
          setAuthError('Google Play Services is not available or needs an update.');
          return;
        }
      }
      setAuthError(cleanAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  }

  const handleLogout = useCallback(async () => {
    // Records not in the cloud yet would stay only on this phone: say so before signing out.
    if (pendingRef.current.size && savePending() > 0) {
      const count = savePending();
      const proceed = await new Promise<boolean>(resolve => {
        Alert.alert(
          'Not backed up yet',
          `${count} ${count === 1 ? 'record has' : 'records have'} not reached the cloud yet. They stay safe on this phone and back up next time you sign in here, but you will not see them on another phone until then.`,
          [
            { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
            { text: 'Back up now', onPress: () => { backUpNow().catch(() => undefined); resolve(false); } },
            { text: 'Sign out anyway', style: 'destructive', onPress: () => resolve(true) },
          ],
        );
      });
      if (!proceed) return;
    }
    try {
      await firebaseLogout();
      await GoogleSignin.signOut().catch(() => undefined);
    } catch {
      // ignore
    }
    await AsyncStorage.multiRemove([CACHED_USER_KEY, LOCAL_ONLY_KEY]).catch(() => undefined);
    setActiveCloudUid(null);
    handleSetLocalOnly(false);
    setUser(null);
    setIsLocked(false);
    await switchDataOwner(null);
    showToast({
      title: 'Logged Out',
      message: 'You have been logged out successfully.',
      type: 'info',
    });
  }, [handleSetLocalOnly, showToast, switchDataOwner, savePending, backUpNow]);

  const handleSaveProfile = useCallback(async ({ displayName }: { displayName: string }) => {
    try {
      await updateUserProfile(displayName);
      setUser((current: any) => current ? { ...current, displayName } : current);
      showToast({
        title: 'Profile Updated',
        message: 'Your name has been updated successfully.',
        type: 'success',
      });
    } catch (err: any) {
      showToast({
        title: 'Update Failed',
        message: err?.message || 'Could not update profile',
        type: 'danger',
      });
      throw err;
    }
  }, [showToast]);

  const handlePasswordChangeFromProfile = useCallback(async () => {
    if (user?.email) {
      try {
        await resetPassword(user.email);
        showToast({
          title: 'Password Reset Sent',
          message: `A reset email has been sent to ${user.email}`,
          type: 'success',
        });
      } catch (err: any) {
        showToast({
          title: 'Reset Failed',
          message: err?.message || 'Could not send reset email',
          type: 'danger',
        });
      }
    }
  }, [user, showToast]);

  const getThemeBg = () => {
    return getAppTheme(state.theme).bg;
  };

  const shouldShowAuthGate = authReady && (!localOnly && (!user || user.isAnonymous));

  const renderAuthGate = () => (
    <AuthGate
      mode={authMode}
      setMode={setAuthMode}
      form={authForm}
      setForm={setAuthForm}
      busy={authBusy}
      error={authError}
      googleDisabled={authBusy}
      onEmailAuth={handleEmailAuth}
      onGoogle={handleGoogleAuth}
      onReset={handleResetPassword}
      onLocal={() => {
        switchDataOwner(LOCAL_DATA_OWNER);
        handleSetLocalOnly(true);
        showToast({
          title: 'Offline Mode Active',
          message: 'Using Daily Hisab locally on this device',
          type: 'info',
        });
      }}
      clearError={() => setAuthError('')}
    />
  );

  const setCurrentTab = useCallback((tab: Tab) => {
    setActiveTab(current => current === tab ? current : tab);
  }, []);

  const unlock = useCallback(() => setIsLocked(false), []);

  /** Saves a new PIN hash and turns the lock on, or turns it off when given null. */
  const setAppLockPin = useCallback((pinHash: string | null) => {
    setState(current => ({
      ...current,
      pinEnabled: Boolean(pinHash),
      securityPin: pinHash || '',
      pinNeedsUpdate: false,
    }));
  }, []);

  const upgradePinHash = useCallback((pinHash: string) => {
    setState(current => (current.pinEnabled ? { ...current, securityPin: pinHash } : current));
  }, []);

  const resetAppLockAfterVerification = useCallback(() => {
    setAppLockPin(null);
    setIsLocked(false);
    showToast({
      title: 'App lock turned off',
      message: 'Turn it on again in Settings with a new PIN.',
      type: 'info',
    });
  }, [setAppLockPin, showToast]);

  const eraseLocalDataAndSignOut = useCallback(async () => {
    // Sign out first: every sync path is gated on a signed-in user, so emptying local data
    // afterwards cannot be mistaken for deletions and pushed to the cloud.
    syncedRef.current = emptySyncedItems();
    await handleLogout();
    try {
      const keys = await AsyncStorage.getAllKeys();
      await AsyncStorage.multiRemove(keys.filter(key => key.startsWith('dailyhisab.') || key.startsWith('@titan') || key.startsWith('wellth.')));
    } catch {
      // Reloading below still clears in-memory state even if some keys remain.
    }
    await reloadAppAsync('Erased local data after a forgotten PIN').catch(() => {
      setState(defaultState);
      setIsLocked(false);
    });
  }, [handleLogout]);
  // Never lock without a PIN to unlock with; screens offer PIN setup instead.
  const lock = useCallback(() => {
    if (appStateSnapshotRef.current.state.pinEnabled) setIsLocked(true);
  }, []);
  const patchState = useCallback((partial: Partial<HisabState>) => {
    setState(prev => ({ ...prev, ...partial }));
  }, []);

  // Phone reminders for EMIs, SIPs, card bills, recurring bills and Udhar. Debounced and run after
  // the UI settles; the planner skips rescheduling when nothing relevant changed.
  useEffect(() => {
    if (!loaded) return;
    const timer = setTimeout(() => {
      whenIdle(() => syncDueReminders(state));
    }, 1500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, state.loans, state.investments, state.creditCards, state.recurringRules, state.debts, state.transactions, state.currency]);

  useEffect(() => onReminderTapped(openTab), [openTab]);

  const todayISO = useTodayISO();

  // Cards saved before dues were a running balance start one today, carrying over what was due.
  useEffect(() => {
    // Wait for the cloud copy, so earlier entries are here before cards are caught up.
    if (!loaded || waitingForCloud) return;
    const started = startCardTracking(state.creditCards || [], state.transactions, todayISO);
    const cards = started || state.creditCards || [];
    // Once per card: set its bill dates and count earlier spends of the bill that is not due yet.
    const caught = catchUpCardBills(cards, state.transactions, todayISO, uid);
    if (!caught) {
      if (started) patch({ creditCards: started });
      return;
    }
    const changed = new Map(caught.changed.map(tx => [tx.id, tx]));
    patch(current => ({
      creditCards: caught.cards,
      transactions: changed.size ? current.transactions.map(tx => changed.get(tx.id) || tx) : current.transactions,
    }));
    const added = Object.entries(caught.added);
    if (added.length) {
      const total = added.reduce((t, [, v]) => t + v, 0);
      const names = added.map(([id]) => caught.cards.find(c => c.id === id)?.name).filter(Boolean).join(', ');
      setTimeout(() => showToast({
        title: 'Card bills updated',
        message: `${money(total, state.currency)} of earlier card spends now counts in ${names} dues, not as money gone from your bank.`,
        type: 'info',
        duration: 5000,
      }), 1500);
    }
    if (caught.ask.length) setTimeout(() => askWhichCard(caught.ask), 2500);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, waitingForCloud, state.creditCards]);

  // FD / RD values grow with interest: once a day, set each one's value to today's value (and mark
  // it matured on its maturity date), so totals, the home screen and reports include the interest.
  useEffect(() => {
    if (!loaded) return;
    const updates = new Map<string, Partial<Investment>>();
    for (const inv of state.investments || []) {
      const info = depositInfo(inv, todayISO);
      if (!info) continue;
      const change: Partial<Investment> = {};
      if (Math.abs((Number(inv.currentValue) || 0) - info.valueToday) >= 1) change.currentValue = info.valueToday;
      if (info.matured && inv.status !== 'matured' && inv.status !== 'completed') change.status = 'matured';
      if (Object.keys(change).length) updates.set(inv.id, change);
    }
    if (!updates.size) return;
    patch(current => ({
      investments: current.investments.map(i => (updates.has(i.id) ? { ...i, ...updates.get(i.id) } : i)),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, todayISO, state.investments]);

  // Budget alerts the moment this month's spending in a category passes 80% or 100%. Shown after
  // the "added" toast so it is not replaced by it; the first load is only a starting point.
  const prevTxRef = useRef<HisabState['transactions'] | null>(null);
  const budgetToastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (budgetToastTimer.current) clearTimeout(budgetToastTimer.current); }, []);
  useEffect(() => {
    if (!loaded) return;
    const before = prevTxRef.current;
    prevTxRef.current = state.transactions;
    if (!before || before === state.transactions) return;
    const crossings = budgetCrossings(before, state.transactions, state.budgets, todayISO.slice(0, 7));
    if (!crossings.length) return;
    const worst = crossings.find(c => c.level === 100) || crossings[0];
    // Not cancelled by the next ledger change (an auto-added bill can follow at once), only on unmount.
    if (budgetToastTimer.current) clearTimeout(budgetToastTimer.current);
    budgetToastTimer.current = setTimeout(() => {
      showToast({
        type: worst.level === 100 ? 'danger' : 'warning',
        title: worst.level === 100 ? `${worst.category} budget crossed ⚠️` : `${worst.category} budget 80% used`,
        message:
          `${formatMoney(worst.spent, state.currency)} of ${formatMoney(worst.limit, state.currency)} this month` +
          (worst.level === 100
            ? `, ${formatMoney(worst.spent - worst.limit, state.currency)} over.`
            : `. ${formatMoney(worst.limit - worst.spent, state.currency)} left.`) +
          (crossings.length > 1 ? ` Also: ${crossings.filter(c => c !== worst).map(c => c.category).join(', ')}.` : ''),
        duration: 4500,
      });
    }, 1700);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, state.transactions]);

  // Recurring bills with auto-add go into the ledger on their due day. Waits for the cloud copy
  // when signed in, so an entry already added on another phone is seen and not doubled.
  const cloudSettled = localOnly || !user || user.isAnonymous || cloudHydrated;
  useEffect(() => {
    if (!loaded || !cloudSettled) return;
    const { entries, doneRuleIds } = dueRecurringEntries(state.recurringRules || [], state.transactions, todayISO);
    if (!doneRuleIds.length) return;
    const month = todayISO.slice(0, 7);
    const done = new Set(doneRuleIds);
    patch(current => ({
      recurringRules: current.recurringRules.map(r => (done.has(r.id) ? { ...r, lastAddedMonth: month } : r)),
    }));
    if (entries.length) {
      addTransactions(
        entries.map(e => ({ ...e, id: uid() })),
        entries.length === 1
          ? `Recurring: ${entries[0].title} added`
          : `${entries.length} recurring bills added: ${entries.map(e => e.title).join(', ')}`,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, cloudSettled, todayISO, state.recurringRules]);

  // Home-screen quick actions (long-press the app icon) arrive as dailyhisab:// links. They are held
  // until the app is loaded, unlocked and signed in, then open the matching screen.
  const { setAppMode } = useAppMode();
  const pendingLinkRef = useRef<QuickAction | null>(null);
  const [linkTick, setLinkTick] = useState(0);
  useEffect(() => {
    const take = (url: string | null) => {
      const action = parseQuickAction(url);
      if (!action) return;
      pendingLinkRef.current = action;
      setLinkTick(t => t + 1);
    };
    Linking.getInitialURL().then(take).catch(() => undefined);
    const sub = Linking.addEventListener('url', event => take(event.url));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    const action = pendingLinkRef.current;
    if (!action || !loaded || isLocked || shouldShowAuthGate) return;
    pendingLinkRef.current = null;
    setAppMode('hisab');
    if (action === 'add-expense') {
      setManual(current => ({ ...current, type: 'expense' }));
      openTab('hisab');
    } else if (action === 'voice') {
      resetVoiceState();
      setVoiceModalOpen(true);
    } else if (action === 'pay') {
      setPhonePeModalOpen(true);
    }
  }, [linkTick, loaded, isLocked, shouldShowAuthGate, openTab, resetVoiceState, setAppMode]);

  const contextValue = useMemo<HisabAppContextValue>(() => ({
    activeTab,
    modules,
    syncStatus,
    localOnly,
    networkOnline,
    user,
    theme: state.theme,
    currency: state.currency,
    isLocked,
    securityPin: state.securityPin,
    biometricEnabled: state.biometricEnabled,
    isRecording: recorderState.isRecording,
    isTranscribing,
    recordingDuration,
    transcribedText,
    voiceParsedEntries,
    voiceModalOpen,
    setVoiceModalOpen,
    phonePeModalOpen,
    setPhonePeModalOpen,
    activeModalOpen,
    setActiveModalOpen,
    confirmVoiceEntries,
    editVoiceInHisab,
    resetVoiceState,
    startRecording,
    stopRecording,
    authReady,
    shouldShowAuthGate,
    renderAuthGate,
    openTab,
    setCurrentTab,
    openAuth,
    toggleVoiceEntry,
    handleVoiceSuggestion,
    unlock,
    lock,
    setAppLockPin,
    upgradePinHash,
    resetAppLockAfterVerification,
    eraseLocalDataAndSignOut,
    pinEnabled: state.pinEnabled,
    pinNeedsUpdate: state.pinNeedsUpdate,
    patchState,
    getThemeBg,
    logoutUser: handleLogout,
    pendingBackupCount,
    backUpNow,
    saveProfile: handleSaveProfile,
    changePassword: handlePasswordChangeFromProfile,
    toast,
    showToast,
    dismissToast,
    actionLoading,
    withActionLoader,
    isRefreshing,
    onRefresh,
    loaded,
    dataSettling,
    dataOwner,
    cloudOwnerReady,
    isTabReady,
    unreadNotifCount,
    setUnreadNotifCount,
    quickText,
    setQuickText,
    categoryFilter,
    setCategoryFilter,
    openCategoryInHisab,
    typeFilter,
    dateFilter,
    openDayInHisab,
    setTypeFilter,
    filterTrigger,
    // Exposed for tab screens & HisabScreenFrame
    state,
    setState,
    defaultState,
    txs,
    currentMonth,
    metrics,
    ledger,
    categories,
    paymentMethods,
    form,
    setForm,
    manual,
    setManual,
    shiftMonth,
    setMonth,
    removeTransaction,
    addTransactions,
    editTransaction,
    saveManual,
    cancelManualEdit,
    saveSmartEntry,
    parseHisab,
    patch,
    addLoan,
    payEmi,
    removeLoan,
    addInvestment,
    addToBox,
    takeFromBox,
    paySip,
    removeInvestment,
    numeric,
    addSalary,
    creditSalary,
    removeSalary,
    updateSalary,
    addDebt,
    settleDebt,
    updateDebt,
    removeDebtPayment,
    removeDebt,
    addFromLine,
    generateRecurringForMonth,
    addRecurring,
    toggleRecurring,
    removeRecurring,
    toggleRecurringAutoAdd,
    getCreditCardSpend,
    monthlyInsights,
    billCalendarEvents,
    addCreditCard,
    removeCreditCard,
    recordCardPayment,
    getCardDues,
    addGoal,
    removeGoal,
    contributeGoal,
    addSplitExpense,
    backupText,
    setBackupText,
    importText,
    setImportText,
    buildBackup,
    importBackup,
  }), [
    activeTab,
    syncStatus,
    localOnly,
    networkOnline,
    user,
    state,
    isLocked,
    recorderState.isRecording,
    isTranscribing,
    recordingDuration,
    transcribedText,
    voiceParsedEntries,
    voiceModalOpen,
    phonePeModalOpen,
    activeModalOpen,
    confirmVoiceEntries,
    editVoiceInHisab,
    resetVoiceState,
    handleVoiceSuggestion,
    authReady,
    shouldShowAuthGate,
    // renderAuthGate closes over these; without them the login form renders stale values
    authForm,
    authMode,
    authBusy,
    authError,
    setAppLockPin,
    upgradePinHash,
    resetAppLockAfterVerification,
    eraseLocalDataAndSignOut,
    openTab,
    setCurrentTab,
    openAuth,
    toggleVoiceEntry,
    handleLogout,
    handleSaveProfile,
    handlePasswordChangeFromProfile,
    toast,
    showToast,
    dismissToast,
    actionLoading,
    withActionLoader,
    isRefreshing,
    onRefresh,
    loaded,
    dataSettling,
    dataOwner,
    cloudOwnerReady,
    isTabReady,
    unreadNotifCount,
    quickText,
    categoryFilter,
    openCategoryInHisab,
    typeFilter,
    dateFilter,
    openDayInHisab,
    filterTrigger,
    txs,
    currentMonth,
    metrics,
    ledger,
    form,
    manual,
    shiftMonth,
    setMonth,
    removeTransaction,
    addTransactions,
    editTransaction,
    monthlyInsights,
    billCalendarEvents,
    backupText,
    importText,
    pendingBackupCount,
  ]);

  const latestValueRef = useRef(contextValue);
  latestValueRef.current = contextValue;
  const listenersRef = useRef(new Set<() => void>());
  const [store] = useState<HisabStore>(() => ({
    get: () => latestValueRef.current,
    subscribe: listener => {
      listenersRef.current.add(listener);
      return () => listenersRef.current.delete(listener);
    },
  }));
  useLayoutEffect(() => {
    listenersRef.current.forEach(listener => listener());
  }, [contextValue]);

  return (
    <HisabStoreContext.Provider value={store}>
      <HisabAppContext.Provider value={contextValue}>
        {children}
        <AppToast toast={toast} onDismiss={dismissToast} />
      </HisabAppContext.Provider>
    </HisabStoreContext.Provider>
  );
}
