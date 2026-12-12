export type Tab = 'dashboard' | 'hisab' | 'loans' | 'invest' | 'salary' | 'debts' | 'planner' | 'budgets' | 'notifications';
/** 'transfer': money moved, not spent, e.g. paying a credit card bill from the bank. */
export type TxType = 'expense' | 'income' | 'investment' | 'emi' | 'transfer';
export type DebtType = 'lent' | 'borrowed';
export type DebtStatus = 'pending' | 'partially_paid' | 'settled';
export type Frequency = 'monthly' | 'weekly' | 'yearly';
export type AuthMode = 'login' | 'register';

export type Transaction = {
  id: string;
  date: string;
  title: string;
  amount: number;
  category: string;
  type: TxType;
  paymentMethod: string;
  notes?: string;
  linkedCreditCardId?: string;
  /** For a credit card bill payment (type 'transfer'): the card it pays. */
  cardPaymentFor?: string;
  /** The record this entry belongs to (an udhar, loan, investment, salary or goal), kept in step with it. */
  link?: TxLink;
};

/**
 * What an entry was made for. `sub` is the repayment id for 'debtPayment'; `principal` is the part
 * of an EMI that reduced the loan, given back to the loan if the entry is deleted.
 */
export type TxLink = {
  kind: 'debt' | 'debtPayment' | 'loan' | 'loanEmi' | 'investment' | 'salary' | 'goal';
  id: string;
  sub?: string;
  principal?: number;
};

export type Loan = {
  id: string;
  name: string;
  lender: string;
  totalPrincipal: number;
  remainingAmount: number;
  monthlyEmi: number;
  interestRate: number;
  emiDay: number;
  status: 'Active' | 'Paid Off';
  /** Loan tenure in months, when known. */
  tenureMonths?: number;
  /** Date (YYYY-MM-DD) the loan started. */
  startDate?: string;
};

export type Investment = {
  id: string;
  name: string;
  category: string;
  type: string;
  monthlySip: number;
  totalInvested: number;
  currentValue: number;
  platform: string;
  startDate: string;
  status?: 'active' | 'completed' | 'matured';
  lastPaidMonth?: string;
  /** FD / RD: interest rate, % a year. */
  interestRate?: number;
  /** FD / RD: tenure in months. */
  tenureMonths?: number;
  /** Savings box: the amount being saved up for (optional). */
  targetAmount?: number;
};

export type SalaryRecord = {
  id: string;
  monthYear: string;
  company: string;
  grossAmount: number;
  deductions: number;
  netAmount: number;
  receivedDate: string;
  status: 'credited' | 'pending';
};

export type DebtPayment = {
  id: string;
  date: string;
  amount: number;
  note?: string;
  /** Ledger entry created for this payment, removed again if the payment is deleted. */
  txId?: string;
};

export type DebtRecord = {
  id: string;
  personName: string;
  type: DebtType;
  amount: number;
  settledAmount: number;
  date: string;
  dueDate?: string;
  notes?: string;
  status: DebtStatus;
  /** Ledger entry for the original lend/borrow, kept in step when the record is edited. */
  txId?: string;
  /** Individual repayments; older records only have settledAmount. */
  payments?: DebtPayment[];
  /** Interest agreed on the udhar, % a year (simple interest). */
  interestRate?: number;
};

export type RecurringRule = {
  id: string;
  title: string;
  amount: number;
  category: string;
  type: TxType;
  paymentMethod: string;
  frequency: Frequency;
  dayOfMonth: number;
  active: boolean;
  /** Add the entry to the ledger by itself on the due day (monthly rules). */
  autoAdd?: boolean;
  /** Month (YYYY-MM) the rule last added its entry, so it is added once a month at most. */
  lastAddedMonth?: string;
};

export type CreditCard = {
  id: string;
  name: string;
  bank: string;
  limit: number;
  statementDay: number;
  dueDay: number;
  /** Amount due when tracking started (duesSince); spends and payments after it are added and subtracted. */
  currentOutstanding: number;
  /** Date (YYYY-MM-DD) from which the card's dues are tracked as a running balance. */
  duesSince?: string;
  /** Bill and due days are set and earlier spends of the unpaid bill period are counted. */
  billCycleSet?: boolean;
};

export type SavingsGoal = {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate?: string;
  monthlyContribution: number;
  status: 'active' | 'completed';
};

export type FinanceInsight = {
  severity: 'good' | 'warning' | 'danger' | 'info';
  title: string;
  detail: string;
};

export type BillCalendarEvent = {
  id: string;
  date: string;
  title: string;
  amount: number;
  type: 'emi' | 'recurring' | 'credit-card' | 'salary' | 'debt' | 'sip';
  status: 'due' | 'paid' | 'pending';
};

export type HisabState = {
  schemaVersion: number;
  currency: string;
  theme: 'midnight' | 'oled' | 'emerald' | 'light' | 'cyber';
  pinEnabled?: boolean;
  /** Set for locks still on the old default (1234) or another easy PIN; Settings asks for a change. */
  pinNeedsUpdate?: boolean;
  securityPin?: string;
  biometricEnabled?: boolean;
  compactMode?: boolean;
  groqKey: string;
  transactions: Transaction[];
  loans: Loan[];
  investments: Investment[];
  salary: SalaryRecord[];
  debts: DebtRecord[];
  recurringRules: RecurringRule[];
  creditCards: CreditCard[];
  savingsGoals: SavingsGoal[];
  budgets: Record<string, number>;
};

export type ModuleItem = {
  id: Tab;
  label: string;
  shortLabel: string;
  icon: string;
  description: string;
};

export type BottomTabItem = {
  id: Tab | 'voice' | 'menu';
  label: string;
  icon: string;
};

/** Accepts a partial state, or an updater built from the latest state so concurrent cloud merges are not overwritten. */
export type HisabPatch = (delta: Partial<HisabState> | ((current: HisabState) => Partial<HisabState>)) => void;
