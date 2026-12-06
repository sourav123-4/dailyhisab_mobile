import { FoodEntry, INDIAN_FOODS, ServingUnit, foodById, gramsFor, nutritionFor } from '../data/indianFoods';

/** One food in a meal, with its amount and nutrition. */
export interface MealItem {
  foodId?: string;
  name: string;
  /** How much, in words: "2 pcs (80 g)", "1 plate (250 g)". */
  amount: string;
  grams: number;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
}

export interface ParsedMeal {
  items: MealItem[];
  /** Parts of the text with no known food in them. */
  unmatched: string[];
  /** Words left over next to a known food that may change it ("fried", a dish name we lack). */
  unknownWords: string[];
  /** Words the spelling fixer guessed at ("salan" read as "salad"); present only when there were any. */
  guesses?: [string, string][];
}

// ---------- Text clean-up ----------

const BENGALI_DIGITS = '০১২৩৪৫৬৭৮৯';
const DEVANAGARI_DIGITS = '०१२३४५६७८९';

const HALF_PAIR_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
};

export function normalizeFoodText(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[০-৯]/g, d => String(BENGALI_DIGITS.indexOf(d)))
    .replace(/[०-९]/g, d => String(DEVANAGARI_DIGITS.indexOf(d)))
    .replace(/½/g, ' 0.5 ')
    .replace(/¼/g, ' 0.25 ')
    .replace(/¾/g, ' 0.75 ')
    .replace(/[“”"'`’!?()[\]{}:।॥]/g, ' ')
    .replace(/\.(?=\s|$)/g, ' ')
    .replace(/\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:and|&|\+)\s+(?:a\s+)?half\b/g, (_m, n) => {
      const base = /^\d+$/.test(n) ? Number(n) : HALF_PAIR_WORDS[n];
      return `${base}.5`;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

const isLatin = (s: string) => /^[a-z0-9 .\-/]+$/.test(s);
const LETTER = /[a-z]/;

// ---------- Numbers and units ----------

const NUMBER_WORDS: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12,
  half: 0.5, quarter: 0.25, couple: 2, few: 3, single: 1, double: 2,
  // Hindi (Roman)
  ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, che: 6, saat: 7, aath: 8, nau: 9, das: 10,
  adha: 0.5, aadha: 0.5, aadhi: 0.5, adhi: 0.5, dedh: 1.5, derh: 1.5, dhai: 2.5, dhaai: 2.5,
  // Bengali (Roman)
  dui: 2, duto: 2, dute: 2, duita: 2, tin: 3, tinte: 3, tinta: 3, charte: 4, charta: 4, panchta: 5, chhoy: 6, choy: 6,
  aat: 8, noy: 9, dosh: 10, ekta: 1, ekti: 1, ekkhana: 1, adh: 0.5, aadh: 0.5, der: 1.5, arai: 2.5, aarai: 2.5,
  // Bengali script
  'এক': 1, 'একটা': 1, 'একটি': 1, 'একখানা': 1, 'দুই': 2, 'দু': 2, 'দুটো': 2, 'দুটি': 2, 'দুটা': 2, 'তিন': 3, 'তিনটে': 3,
  'তিনটি': 3, 'তিনটা': 3, 'চার': 4, 'চারটে': 4, 'চারটি': 4, 'পাঁচ': 5, 'পাঁচটা': 5, 'পাঁচটি': 5, 'ছয়': 6, 'সাত': 7,
  'আট': 8, 'নয়': 9, 'দশ': 10, 'আধা': 0.5, 'আধ': 0.5, 'অর্ধেক': 0.5, 'দেড়': 1.5, 'আড়াই': 2.5,
  // Devanagari
  'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'छह': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10,
  'आधा': 0.5, 'आधी': 0.5, 'डेढ़': 1.5, 'ढाई': 2.5,
};

type Unit = ServingUnit | 'g' | 'kg' | 'ml' | 'l';

const UNIT_WORDS: Record<string, Unit> = {
  g: 'g', gm: 'g', gms: 'g', gram: 'g', grams: 'g', gr: 'g', grm: 'g', grms: 'g', 'গ্রাম': 'g', 'ग्राम': 'g',
  kg: 'kg', kilo: 'kg', kgs: 'kg',
  ml: 'ml', mls: 'ml', 'মিলি': 'ml', 'एमएल': 'ml',
  l: 'l', litre: 'l', liter: 'l', litres: 'l', liters: 'l', ltr: 'l', 'লিটার': 'l', 'लीटर': 'l',
  piece: 'piece', pieces: 'piece', pc: 'piece', pcs: 'piece', nos: 'piece', bar: 'piece', bars: 'piece', cube: 'piece', cubes: 'piece',
  ta: 'piece', ti: 'piece', to: 'piece', te: 'piece',
  khana: 'piece', khan: 'piece', tukro: 'piece', tukra: 'piece', tukda: 'piece', 'টা': 'piece', 'টি': 'piece', 'টো': 'piece',
  'টে': 'piece', 'খানা': 'piece', 'পিস': 'piece', 'টুকরো': 'piece', 'पीस': 'piece', 'टुकड़ा': 'piece', 'टुकड़े': 'piece',
  bowl: 'bowl', bowls: 'bowl', bati: 'bowl', baati: 'bowl', bowlful: 'bowl', 'বাটি': 'bowl', 'कटोरा': 'bowl', 'बाउल': 'bowl',
  katori: 'katori', katoris: 'katori', katora: 'katori', 'कटोरी': 'katori', 'কাটোরি': 'katori',
  plate: 'plate', plates: 'plate', thala: 'plate', thali: 'plate', 'থালা': 'plate', 'প্লেট': 'plate', 'प्लेट': 'plate', 'थाली': 'plate',
  cup: 'cup', cups: 'cup', kap: 'cup', mug: 'cup', 'কাপ': 'cup', 'कप': 'cup',
  glass: 'glass', glasses: 'glass', gilas: 'glass', 'গ্লাস': 'glass', 'गिलास': 'glass',
  tbsp: 'tbsp', tbspn: 'tbsp', tablespoon: 'tbsp', tablespoons: 'tbsp', spoon: 'tbsp', spoons: 'tbsp', chamach: 'tbsp', chammach: 'tbsp',
  chamoch: 'tbsp', chamuch: 'tbsp', 'চামচ': 'tbsp', 'चम्मच': 'tbsp',
  tsp: 'tsp', tspn: 'tsp', teaspoon: 'tsp', teaspoons: 'tsp',
  slice: 'slice', slices: 'slice', 'স্লাইস': 'slice', 'स्लाइस': 'slice',
  scoop: 'scoop', scoops: 'scoop', 'স্কুপ': 'scoop',
  handful: 'handful', handfuls: 'handful', mutthi: 'handful', muthi: 'handful', 'মুঠো': 'handful', 'मुट्ठी': 'handful',
  packet: 'packet', packets: 'packet', pack: 'packet', packs: 'packet', pkt: 'packet', can: 'packet', bottle: 'packet',
  'প্যাকেট': 'packet', 'पैकेट': 'packet',
};

const SIZE_WORDS: Record<string, number> = {
  small: 0.7, chhota: 0.7, chota: 0.7, choto: 0.7, 'ছোট': 0.7, 'छोटा': 0.7, 'छोटी': 0.7, mini: 0.6,
  big: 1.3, large: 1.3, bada: 1.3, bara: 1.3, boro: 1.3, 'বড়': 1.3, 'বড়ো': 1.3, 'बड़ा': 1.3, 'बड़ी': 1.3,
  xl: 1.4, jumbo: 1.4, heavy: 1.3, full: 1, medium: 1,
};

/** Words that carry no food meaning, so leftovers are not reported as unknown. */
const FILLER = new Set([
  'of', 'the', 'some', 'little', 'bit', 'more', 'extra', 'less', 'plain', 'home', 'homemade', 'made', 'cooked', 'fresh', 'hot',
  'cold', 'spicy', 'masala', 'style', 'today', 'ate', 'had', 'eaten', 'took', 'drank', 'having', 'eating', 'i', 'my', 'for', 'in', 'at', 'on', 'lunch', 'dinner',
  'whole', 'boiled', 'steamed', 'grilled', 'roasted', 'baked', 'poached', 'raw', 'dry', 'soaked', 'mashed', 'chopped', 'sliced',
  'breakfast', 'brunch', 'afternoon', 'snack', 'snacks', 'meal', 'combo', 'evening', 'morning', 'night', 'post', 'pre', 'workout', 'gym',
  'approx', 'roughly', 'almost', 'maybe', 'about', 'around', 'x', 'nos', 'each', 'along', 'also', 'just', 'only',
  'ka', 'ki', 'ke', 'ko', 'wala', 'wali', 'er', 'r', 'ar', 'aar', 'diye', 'sathe', 'shathe', 'songe', 'aur', 'and', 'with',
  'or', 'thoda', 'thodi', 'ektu', 'kom', 'beshi', 'jhol', 'curry', 'gravy', 'bhaja', 'sabzi', 'sabji', 'fry', 'piece', 'pieces',
  'plus', 'then', 'full', 'medium', 'regular', 'normal', 'serving', 'servings', 'portion', 'quantity',
  'khaoa', 'khelam', 'khailam', 'khaya', 'khaye', 'khana', 'khabar', 'diner', 'raater', 'dupurer', 'sokaler', 'nashta', 'tiffin',
  'dalna', 'ghonto', 'kosha', 'bhuna', 'tadka', 'tarka', 'chorchori', 'jhaal', 'jhal', 'shorshe', 'posto', 'bhapa', 'dom',
  'और', 'के', 'की', 'का', 'साथ', 'थोड़ा', 'सब्जी', 'करी', 'फ्राई', 'আর', 'এবং', 'ও', 'দিয়ে', 'সাথে', 'সঙ্গে', 'একটু', 'এর', 'র',
  'ডালনা', 'ঝোল', 'তরকারি', 'ভাজা', 'কষা', 'ঘন্ট', 'চচ্চড়ি', 'ঝাল', 'সর্ষে', 'পোস্ত', 'ভাপা',
]);

/** Generic dish words ("ki sabzi", "er torkari", "curry") that only describe the food before them. */
const GENERIC_AFTER_FOOD = new Set(['sabzi', 'sabji', 'subzi', 'tarkari', 'torkari', 'curry', 'vegetable curry', 'veg curry', 'তরকারি', 'सब्जी', 'सब्ज़ी']);

// Splits a meal into parts: commas, "and", "with", "aur", "ar", "diye", script equivalents.
const SEPARATORS =
  /\s*(?:,|;|\+|&|\n|\/(?!\d)|\balong with\b|\band\b|\bwith\b|\bn\b|\baur\b|\bor\b|\bplus\b|\bthen\b|\bar\b|\baar\b|\bebong\b|\bdiye\b|\bsathe\b|\bshathe\b|\bsonge\b|\bke saath\b|\bke sath\b|\bsaath\b|(?:^|\s)o(?=\s)|\s(?:और|के साथ|साथ|আর|এবং|ও|দিয়ে|সাথে|সঙ্গে)(?=\s|$))\s*/;

// ---------- Food lookup ----------

type AliasEntry = { alias: string; food: FoodEntry; latin: boolean };

const ALIASES: AliasEntry[] = INDIAN_FOODS.flatMap(food =>
  food.aliases.map(a => {
    const alias = a.normalize('NFC').toLowerCase();
    return { alias, food, latin: isLatin(alias) };
  }),
).sort((a, b) => b.alias.length - a.alias.length);

// ---------- Spelling tolerance ----------

/** Every Roman word that appears in a food name, plus amount and filler words. */
const KNOWN_WORDS = new Set<string>([
  ...ALIASES.filter(a => a.latin).flatMap(a => a.alias.split(' ')),
  ...Object.keys(NUMBER_WORDS),
  ...Object.keys(UNIT_WORDS),
  ...Object.keys(SIZE_WORDS),
  ...FILLER,
]);
/** Single-word Roman food names that a misspelt word can be matched to. */
const FOOD_WORDS = [...new Set(ALIASES.filter(a => a.latin && !a.alias.includes(' ')).map(a => a.alias))];

function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j += 1) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, cur[j]);
    }
    if (best > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

/** Common human shorthand & vowel-dropped typos for everyday Indian foods and sizes. */
const SHORTHAND_WORDS: Record<string, string> = {
  chikn: 'chicken', chkn: 'chicken', chiken: 'chicken', chikken: 'chicken', chckn: 'chicken',
  panir: 'paneer', panner: 'paneer', paner: 'paneer', pnr: 'paneer',
  partha: 'paratha', pratha: 'paratha', parotha: 'paratha', porotta: 'paratha',
  biryni: 'biryani', bryni: 'biryani', omlete: 'omelette', omlt: 'omelette',
  mutn: 'mutton', muttn: 'mutton', khchdi: 'khichdi', kchdi: 'khichdi',
  bnana: 'banana', banna: 'banana', wtr: 'water', watr: 'water',
  thli: 'thali', lrg: 'large', larg: 'large', med: 'medium', mdm: 'medium',
  sml: 'small', smll: 'small', chwl: 'chawal',
};

const isSubsequence = (short: string, full: string) => {
  let i = 0;
  for (let j = 0; j < full.length && i < short.length; j += 1) {
    if (short[i] === full[j]) i += 1;
  }
  return i === short.length;
};

/**
 * Corrects misspelt food words ("chiken" → "chicken", "chikn" → "chicken", "panner" → "paneer"):
 * matches explicit shorthand, or an unknown word of 4+ letters to the unique food word starting with
 * the same letter within 1 edit (2 for 7+ letters, or 2-3 when all letters are a subsequence of the
 * target word, catching vowel-dropped typing). Ambiguous or distant words are left for the AI.
 */
export function correctSpelling(clean: string): { text: string; fixes: [string, string][] } {
  const fixes: [string, string][] = [];
  const text = clean.replace(/[a-z]{3,}/g, word => {
    if (word in SHORTHAND_WORDS) {
      const fixed = SHORTHAND_WORDS[word];
      fixes.push([word, fixed]);
      return fixed;
    }
    if (word.length < 4) return word;
    if (KNOWN_WORDS.has(word) || KNOWN_WORDS.has(word.replace(/(?:es|s|er|r)$/, ''))) return word;
    const baseMax = word.length >= 7 ? 2 : 1;
    let best: string | null = null;
    let bestD = 99;
    let tie = false;
    for (const cand of FOOD_WORDS) {
      if (cand[0] !== word[0] || cand.length < 3) continue;
      const max = isSubsequence(word, cand) ? Math.min(3, Math.max(baseMax, 2)) : baseMax;
      const d = editDistance(word, cand, max);
      if (d <= max) {
        if (d < bestD) {
          best = cand;
          bestD = d;
          tie = false;
        } else if (d === bestD && cand !== best) {
          tie = true;
        }
      }
    }
    if (!best || tie) return word;
    fixes.push([word, best]);
    return best;
  });
  return { text, fixes };
}

type Span = { start: number; end: number };
type FoodHit = Span & { food: FoodEntry };
type QtyHit = Span & { count: number; unit: Unit | null; used?: boolean };

/** Plural and Bengali case endings that may follow a Roman food word: rotis, eggs, daler, macher. */
const LATIN_SUFFIX = /^(?:es|s|er|r|ra|gulo|guli|wala)?(?![a-z])/;
const INDIC_LETTER = /[\u0980-\u09ff\u0900-\u097f]/;
/** Endings after a Bengali/Hindi food word (ডালের, মাছটা, রুটিগুলো, अंडे); "ডালনা" is not "ডাল". */
const INDIC_SUFFIX = /^(?:এর|ের|র|ে|টা|টি|টো|টুকু|গুলো|গুলি|খানা|ও|ें|े|ों|ियाँ|ियां)?(?![\u0980-\u09ff\u0900-\u097f])/;

function findFoods(seg: string): FoodHit[] {
  const used: boolean[] = new Array(seg.length).fill(false);
  const hits: FoodHit[] = [];
  for (const { alias, food, latin } of ALIASES) {
    let from = 0;
    while (from <= seg.length - alias.length) {
      const at = seg.indexOf(alias, from);
      if (at < 0) break;
      from = at + 1;
      let end = at + alias.length;
      const before = at > 0 ? seg[at - 1] : ' ';
      if (latin ? LETTER.test(before) : INDIC_LETTER.test(before)) continue;
      const suffix = seg.slice(end).match(latin ? LATIN_SUFFIX : INDIC_SUFFIX);
      if (!suffix) continue;
      end += suffix[0].length;
      if (used.slice(at, end).some(Boolean)) continue;
      for (let i = at; i < end; i += 1) used[i] = true;
      hits.push({ start: at, end, food });
    }
  }
  return hits.sort((a, b) => a.start - b.start);
}

const NUM = '(\\d+(?:\\.\\d+)?(?:\\s*/\\s*\\d+)?)';

function parseNumber(raw: string): number {
  if (raw.includes('/')) {
    const [a, b] = raw.split('/').map(s => Number(s.trim()));
    return b ? a / b : a;
  }
  return Number(raw);
}

function findQuantities(seg: string, foods: FoodHit[]): QtyHit[] {
  // Hide the food words so their letters are not read as numbers or units.
  let masked = seg;
  for (const f of foods) masked = masked.slice(0, f.start) + ' '.repeat(f.end - f.start) + masked.slice(f.end);
  const tokens = [...masked.matchAll(/\S+/g)].map(m => ({ text: m[0], start: m.index!, end: m.index! + m[0].length }));
  const out: QtyHit[] = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    let count: number | null = null;
    let unit: Unit | null = null;
    let end = tok.end;
    // "2", "1.5", "1/2", "2x", "x2", "200g", "2ta", "2টো"
    const glued = tok.text.match(new RegExp(`^(?:x|×)?${NUM}(?:x|×)?([^\\d.\\s/]*)$`));
    if (glued) {
      count = parseNumber(glued[1]);
      const tail = glued[2];
      if (tail) {
        if (UNIT_WORDS[tail]) unit = UNIT_WORDS[tail];
        else if (tail !== 'x' && tail !== '×') count = null;
      }
    } else if (tok.text in NUMBER_WORDS) {
      count = NUMBER_WORDS[tok.text];
    } else if (UNIT_WORDS[tok.text] && !['ta', 'ti', 'to', 'te', 'khan', 'khana', 'can', 'l', 'g', 'gr'].includes(tok.text)) {
      // A unit on its own: "bowl of dal" = 1 bowl.
      count = 1;
      unit = UNIT_WORDS[tok.text];
    }
    if (count === null || !(count > 0)) continue;
    if (!unit && tokens[i + 1] && UNIT_WORDS[tokens[i + 1].text]) {
      unit = UNIT_WORDS[tokens[i + 1].text];
      end = tokens[i + 1].end;
      i += 1;
    }
    // "half plate" / "ek plate": number word followed by a unit word was handled above.
    out.push({ start: tok.start, end, count, unit });
  }
  // "2 x 3"-style doubles are rare; merge "1 1/2" into 1.5.
  return out;
}

const UNIT_LABEL: Record<Unit, [string, string]> = {
  g: ['g', 'g'], kg: ['kg', 'kg'], ml: ['ml', 'ml'], l: ['l', 'l'],
  piece: ['pc', 'pcs'], bowl: ['bowl', 'bowls'], katori: ['katori', 'katori'], plate: ['plate', 'plates'], cup: ['cup', 'cups'],
  glass: ['glass', 'glasses'], tbsp: ['tbsp', 'tbsp'], tsp: ['tsp', 'tsp'], slice: ['slice', 'slices'], scoop: ['scoop', 'scoops'],
  handful: ['handful', 'handfuls'], packet: ['packet', 'packets'],
};

const fmtCount = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100));
const isLiquid = (food: FoodEntry) => ['glass', 'cup'].includes(food.serving.unit) && food.per100.kcal < 120;
const LIQUID_UNITS = new Set<Unit>(['glass', 'cup', 'ml', 'l']);
const THALI_WORDS = new Set(['thali', 'থালি', 'थाली']);

function describe(food: FoodEntry, qty: QtyHit | undefined, grams: number, size: number): string {
  const explicitWeight = qty?.unit === 'g' || qty?.unit === 'kg';
  const explicitVolume = qty?.unit === 'ml' || qty?.unit === 'l';
  const unitText = explicitWeight ? 'g' : explicitVolume ? 'ml' : isLiquid(food) ? 'ml' : 'g';
  const g = `${Math.round(grams)} ${unitText}`;
  const sizePrefix = size === 1 ? '' : `${size < 1 ? 'small' : 'large'} `;
  if (!qty) {
    if (size === 1) return food.serving.label;
    const base = food.serving.label.replace(/^1\s+/, '').replace(/\s*\([^)]*\)$/, '');
    return /^\d+\s*(?:g|ml)$/i.test(base) ? `${sizePrefix}serving (${g})` : `${sizePrefix}${base} (${g})`;
  }
  if (explicitWeight || explicitVolume) return g;
  const unit = qty.unit ?? 'piece';
  const [one, many] = UNIT_LABEL[unit];
  return `${fmtCount(qty.count)} ${sizePrefix}${qty.count > 1 ? many : one} (${g})`;
}

/**
 * Reads a typed meal in English, Hindi or Bengali (Roman, Devanagari or Bengali script), e.g.
 * "2 roti, dal and 100 g paneer", "ek plate bhaat, dal ar macher jhol", "দুটো রুটি আর ডিমের ডালনা",
 * into foods with amounts, using the built-in Indian food table. Amounts follow the words next to
 * each food: numbers, units (katori, plate, piece, g, ml) and size words (small, boro).
 */
export function parseMeal(text: string): ParsedMeal {
  const spelled = correctSpelling(normalizeFoodText(text));
  const clean = spelled.text;
  // Fixes from the shorthand list ("chikn", "pnr") are certain; near-spellings are only guesses.
  const guesses = spelled.fixes.filter(([word]) => !(word in SHORTHAND_WORDS));
  const rawItems: (MealItem & { seg: string; explicit: boolean })[] = [];
  const unmatched: string[] = [];
  const unknownWords: string[] = [];
  if (!clean) return { items: [], unmatched, unknownWords };

  for (const rawSeg of clean.split(SEPARATORS)) {
    const seg = (rawSeg || '').trim();
    if (!seg) continue;
    // "aloo gobi ki sabzi" is one dish: drop a generic dish word that follows another food.
    let foods = findFoods(seg).filter((hit, i, all) => !(i > 0 && GENERIC_AFTER_FOOD.has(seg.slice(hit.start, hit.end).replace(/(?:es|s|er|r)$/, ''))));
    // Bare "thali" with no other food in the segment means a standard Veg thali.
    if (!foods.length) {
      const thaliMatch = seg.match(/(?:^|\s)(thali|থালি|थाली)(?=\s|$)/);
      const vegThali = foodById('veg_thali');
      if (thaliMatch && vegThali) {
        const start = thaliMatch.index! + (thaliMatch[0].startsWith(' ') ? 1 : 0);
        foods = [{ start, end: start + thaliMatch[1].length, food: vegThali }];
      }
    }
    if (!foods.length) {
      if (/[a-zঀ-৿ऀ-ॿ]{2,}/.test(seg) && !seg.split(' ').every(w => FILLER.has(w) || w in NUMBER_WORDS || w in UNIT_WORDS || w in SIZE_WORDS || /^\d/.test(w))) {
        unmatched.push(seg);
      }
      continue;
    }
    const qtys = findQuantities(seg, foods);
    const segWords = seg.split(' ');
    const segSizeWord = segWords.find(w => w in SIZE_WORDS);
    const segSize = segSizeWord ? SIZE_WORDS[segSizeWord] : 1;

    foods.forEach((hit, idx) => {
      const prevEnd = idx > 0 ? foods[idx - 1].end : 0;
      const nextStart = idx + 1 < foods.length ? foods[idx + 1].start : seg.length;
      // The amount usually comes before the food ("2 roti"); otherwise right after it ("roti 2").
      let qty = [...qtys].reverse().find(q => !q.used && q.end <= hit.start && q.start >= prevEnd);
      if (!qty) qty = qtys.find(q => !q.used && q.start >= hit.end && q.start < nextStart);
      if (qty) qty.used = true;

      // Liquid units on sattu ("1 glass sattu", "250ml sattu") mean sattu drink, whereas weight/scoop ("sattu 50gm") means powder.
      let resolvedFood = hit.food;
      if (resolvedFood.id === 'sattu_powder' && qty?.unit && LIQUID_UNITS.has(qty.unit)) {
        resolvedFood = foodById('sattu') || resolvedFood;
      }

      const localSlice = `${seg.slice(prevEnd, hit.start)} ${seg.slice(hit.end, nextStart)}`.trim();
      const localSizeWord = localSlice ? localSlice.split(/\s+/).find(w => w in SIZE_WORDS) : undefined;
      const size = localSizeWord ? SIZE_WORDS[localSizeWord] : foods.length === 1 ? segSize : 1;

      let grams: number;
      if (!qty) grams = resolvedFood.serving.grams * size;
      else if (qty.unit === 'g' || qty.unit === 'ml') grams = qty.count;
      else if (qty.unit === 'kg' || qty.unit === 'l') grams = qty.count * 1000;
      else grams = gramsFor(resolvedFood, qty.unit, qty.count) * size;
      grams = Math.min(Math.max(grams, 1), 3000);

      rawItems.push({
        seg,
        explicit: !!qty,
        foodId: resolvedFood.id,
        name: resolvedFood.name,
        amount: describe(resolvedFood, qty, grams, size),
        grams: Math.round(grams),
        ...nutritionFor(resolvedFood, grams),
      });
    });

    // Words that are neither food, amount nor filler: a dish we may not know.
    let rest = seg;
    for (const f of foods) rest = rest.slice(0, f.start) + ' '.repeat(f.end - f.start) + rest.slice(f.end);
    for (const w of rest.split(' ')) {
      if (w.length < 3 || FILLER.has(w) || w in NUMBER_WORDS || w in UNIT_WORDS || w in SIZE_WORDS || THALI_WORDS.has(w) || /^[\d.x×/]+/.test(w)) continue;
      unknownWords.push(w);
    }
  }

  // "sattu 50gm with water" or "1 scoop whey with water": omit redundant 0-kcal water when paired with other foods.
  const hasNonWater = rawItems.some(i => i.foodId !== 'water');
  // "tea with milk and sugar" is one drink: chai and coffee already include them. Milk or sugar
  // with its own amount ("chai with 2 spoon sugar") is still counted.
  const drinkSegs = new Set(rawItems.filter(i => i.foodId === 'tea' || i.foodId === 'coffee').map(i => i.seg));
  const inDrink = (i: { seg: string; foodId?: string; explicit: boolean }) =>
    !i.explicit && (i.foodId === 'milk' || i.foodId === 'sugar') && (drinkSegs.has(i.seg) || drinkSegs.size > 0 && rawItems.length <= 3);
  const items: MealItem[] = rawItems
    .filter(i => !(hasNonWater && i.foodId === 'water') && !inDrink(i))
    .map(({ seg: _seg, explicit: _explicit, ...item }) => item);

  return guesses.length ? { items, unmatched, unknownWords, guesses } : { items, unmatched, unknownWords };
}

/** Adds up a meal's items. Calories are summed from the items, not recomputed. */
export function mealTotals(items: Pick<MealItem, 'calories' | 'protein' | 'carbs' | 'fats'>[]) {
  const sum = (k: 'calories' | 'protein' | 'carbs' | 'fats') => items.reduce((s, i) => s + (Number(i[k]) || 0), 0);
  return {
    calories: Math.round(sum('calories')),
    protein: Math.round(sum('protein')),
    carbs: Math.round(sum('carbs')),
    fats: Math.round(sum('fats')),
  };
}

/** "Roti / chapati · 2 pcs (80 g) · 211 kcal" */
export const itemLabel = (i: Pick<MealItem, 'name' | 'amount' | 'calories'>) => `${i.name} · ${i.amount} · ${Math.round(i.calories)} kcal`;
