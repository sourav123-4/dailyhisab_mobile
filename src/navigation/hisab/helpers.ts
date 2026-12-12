/** Constants and plain helpers used across Daily Hisab's app state. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { deleteFromCloud, saveToCloud } from '../../services/sync';
import { BottomTabItem, DebtType, HisabState, Tab, Transaction, TxType } from '../../types';
import { localDateISO, localMonthISO } from '../../utils/date';
import { formatMoney, parseAmount } from '../../utils/money';
import { scopedStorageKey, TITANFIT_STORAGE_KEYS } from '../../services/dataOwner';

export const STORAGE_KEY = 'dailyhisab.mobile.state.v2';
export const oldStorageKey = 'dailyhisab.mobile.state.v1';
export const LOCAL_ONLY_KEY = 'dailyhisab.auth.localOnly';
export const CACHED_USER_KEY = 'dailyhisab.auth.user';
export const DELETED_IDS_STORAGE_KEY = 'dailyhisab.deleted_ids.v1';
export const categories = ['Food', 'Bills', 'Transport', 'Shopping', 'Entertainment', 'Health', 'F&O Trading', 'Stocks', 'EMI', 'Investment', 'Income', 'Others'];
export const paymentMethods = ['UPI', 'Cash', 'Credit Card', 'NetBanking', 'Auto-Debit'];
export const modules: Array<{ id: Tab; label: string; shortLabel: string; icon: string; description: string }> = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: '📊', description: 'Balance, insights and recent ledger' },
  { id: 'hisab', label: 'Daily Hisab', shortLabel: 'Hisab', icon: '📝', description: 'Smart voice/text and manual entries' },
  { id: 'loans', label: 'Loans & EMIs', shortLabel: 'Loans', icon: '💳', description: 'Principal, EMI and payoff progress' },
  { id: 'invest', label: 'Investments & SIP', shortLabel: 'Invest', icon: '📈', description: 'Portfolio, SIP and platforms' },
  { id: 'salary', label: 'Salary & Income', shortLabel: 'Salary', icon: '💵', description: 'Gross, deductions and net credit' },
  { id: 'debts', label: 'Udhar & Debts', shortLabel: 'Udhar', icon: '🤝', description: 'Lent, borrowed and settlements' },
  { id: 'planner', label: 'Planner & Goals', shortLabel: 'Planner', icon: '🎯', description: 'EMI, SIP, cards and recurring dues' },
  { id: 'budgets', label: 'Budgets & Backup', shortLabel: 'Backup', icon: '⚙️', description: 'Budgets, cards, backup and app keys' },
];
export const bottomTabs: BottomTabItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: '📊' },
  { id: 'hisab', label: 'Hisab', icon: '📝' },
  { id: 'voice', label: 'Voice AI', icon: '🎙️' },
  { id: 'debts', label: 'Udhar', icon: '🤝' },
  { id: 'budgets', label: 'Settings', icon: '⚙️' },
];
export const routeByTab: Record<Tab, string> = {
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


export const uid = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`;
export const today = () => localDateISO();
export const monthNow = () => localMonthISO();
export function normalizeDateToISO(dateStr?: string): string {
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
export const numeric = (value: string | number | undefined) => parseAmount(value);

export type DebtEdit = { personName?: string; amount?: number | string; type?: DebtType; dueDate?: string; notes?: string; interestRate?: number };

/** Runs `fn` when the JS thread is idle (after touches and animations), like the retired InteractionManager. */
export const whenIdle = (fn: () => void) => {
  const idle = (globalThis as any).requestIdleCallback as ((cb: () => void, opts?: { timeout: number }) => number) | undefined;
  if (idle) idle(fn, { timeout: 2000 });
  else setTimeout(fn, 0);
};
export const clampDay = (value: number) => Math.min(31, Math.max(1, Math.round(value || 1)));
export const money = formatMoney;
export const csvCell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;

export const defaultState: HisabState = {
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
export const CATEGORY_KEYWORDS: Array<[string, string[]]> = [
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

export const CATEGORY_PATTERNS = CATEGORY_KEYWORDS.map(([category, words]) => [
  category,
  new RegExp(`(^|[^a-z])(${words.map(w => w.replace(/ /g, '\\s+')).join('|')})(e?s)?(?![a-z])`, 'i'),
] as const);

// Single-word food names of 5+ letters, for catching spelling variants ("dhaniya" ~ "dhania").
export const FOOD_WORDS = (CATEGORY_KEYWORDS.find(([category]) => category === 'Food')?.[1] || []).filter(w => w.length >= 5 && !w.includes(' '));

/** True when a and b differ by at most one inserted, removed or changed letter. */
export function withinOneEdit(a: string, b: string): boolean {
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

export function categoryFor(text: string): string {
  const source = text.toLowerCase();
  const exact = CATEGORY_PATTERNS.find(([, pattern]) => pattern.test(source))?.[0];
  if (exact) return exact;
  const words = source.split(/[^a-z]+/).filter(w => w.length >= 5);
  return words.some(w => FOOD_WORDS.some(f => withinOneEdit(w, f))) ? 'Food' : 'Others';
}

export const KNOWN_CATEGORIES = new Set(CATEGORY_KEYWORDS.map(([category]) => category));

/**
 * The AI's category, unless it is missing, unknown or "Others" — then the item name (and failing
 * that the full sentence) is matched against the keyword lists, so "200 green peas" is Food.
 */
export function resolveCategory(aiCategory: unknown, title: string, sentence: string): string {
  // A clear keyword in the item's own name (LIC, khoya, chowmein, water…) is more reliable than
  // the AI's guess, so it wins. The AI decides only when the name has no known keyword.
  const fromTitle = categoryFor(title);
  if (fromTitle !== 'Others') return fromTitle;
  const fromAi = typeof aiCategory === 'string' ? aiCategory.trim() : '';
  if (fromAi && fromAi !== 'Others' && KNOWN_CATEGORIES.has(fromAi)) return fromAi;
  return categoryFor(sentence);
}

// Categories a plain spend can be moved into without changing its type.
export const SPEND_CATEGORIES = new Set(['Food', 'Transport', 'Bills', 'Health', 'Entertainment', 'Shopping']);

/** Re-checks entries saved as "Others" (e.g. "Green peas") against the keyword lists. */
export function recategorizeOthers(transactions: Transaction[]): Transaction[] {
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

export function parseHisab(text: string): Transaction[] {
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

export function migrateState(raw: any): HisabState {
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

export function mergeById<T extends { id?: string }>(local: T[], cloud: T[], deletedIds?: Set<string>): T[] {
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

export function haveItemsChanged<T extends { id?: string }>(a: T[], b: T[]): boolean {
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

export function isDummyDataItem(_item: any) {
  return false;
}

export function removeDummyDataItems<T>(items: T[]): T[] {
  return items || [];
}

export function removeDummyDataFromState(data: HisabState): HisabState {
  return data;
}

export function hasDummyData(_data: HisabState) {
  return false;
}

export type CloudArrayKey = 'transactions' | 'salary' | 'loans' | 'investments' | 'debts' | 'recurringRules' | 'creditCards' | 'savingsGoals';

/** Per-account list of records not yet confirmed in the cloud (see the backup queue). */
export const PENDING_BACKUP_KEY = 'dailyhisab.pendingBackup';

export const cloudArrayCollections: Array<[CloudArrayKey, CloudArrayKey]> = [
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
export const LOCAL_PART_KEYS = cloudArrayCollections.map(([, key]) => key);

/**
 * The exact objects last known to match the cloud. State updates are immutable, so an item whose
 * reference is unchanged needs no upload; this keeps each sync proportional to what was edited
 * instead of re-serialising every record.
 */
export type SyncedItems = {
  items: Record<CloudArrayKey, Map<string, unknown>>;
  budgets: string;
};

// Budgets are one small object, compared by content so key order and merges don't matter.
export const budgetsKey = (budgets: Record<string, number> | undefined) =>
  JSON.stringify(Object.keys(budgets || {}).sort().map(key => [key, budgets![key]]));

export function emptySyncedItems(): SyncedItems {
  return {
    items: Object.fromEntries(cloudArrayCollections.map(([, key]) => [key, new Map()])) as SyncedItems['items'],
    budgets: '',
  };
}

export function hasUnsyncedChanges(data: HisabState, synced: SyncedItems) {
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
export async function syncStateToCloud(data: HisabState, synced: SyncedItems, deletedIds: Set<string>) {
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
export async function claimLegacyData(owner: string | null, legacyRaw: string | null) {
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
