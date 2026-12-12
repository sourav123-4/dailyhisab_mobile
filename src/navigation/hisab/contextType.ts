import type { ReactNode } from 'react';
import type { BillCalendarEvent, CreditCard, FinanceInsight, HisabState, Investment, Loan, ModuleItem, SalaryRecord, SavingsGoal, Tab, Transaction } from '../../types';
import type { ToastConfig } from '../../components/AppToast';
import type { QuickLineKind } from '../../utils/quickLine';
import type { LedgerSummary } from '../../utils/ledger';
import type { DebtEdit } from './helpers';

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
