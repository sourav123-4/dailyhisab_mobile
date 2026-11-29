import { correctSpelling, mealTotals, parseMeal } from '../mealParser';
import { INDIAN_FOODS } from '../../data/indianFoods';
import { itemsFromAi, analyzeFoodFromName } from '../../services/nutritionAiService';

jest.mock('../../services/geminiAiService', () => ({ getActiveGeminiApiKey: async () => null }));
jest.mock('../../services/aiProxy', () => ({ geminiGenerateContent: jest.fn(), isAiProxyAvailable: () => false }));

const read = (text: string) => parseMeal(text).items.map(i => [i.foodId, i.grams]);

describe('food table', () => {
  it('has consistent numbers: calories match protein, carbs and fat within 15% (fibre in fruit counts as carbs)', () => {
    for (const f of INDIAN_FOODS) {
      const { kcal, protein, carbs, fats } = f.per100;
      if (kcal < 20) continue;
      const atwater = protein * 4 + carbs * 4 + fats * 9;
      expect({ id: f.id, off: Math.abs(atwater - kcal) / kcal <= 0.15 }).toEqual({ id: f.id, off: true });
    }
  });

  it('has unique ids', () => {
    expect(new Set(INDIAN_FOODS.map(f => f.id)).size).toBe(INDIAN_FOODS.length);
  });
});

describe('parseMeal', () => {
  it('gives each food its own amount', () => {
    expect(read('2 roti, dal and 100 g paneer')).toEqual([['roti', 80], ['dal', 150], ['paneer', 100]]);
  });

  it('reads Romanised Bengali', () => {
    expect(read('ek plate bhaat, dal ar macher jhol')).toEqual([['rice', 250], ['dal', 150], ['fish_curry', 120]]);
    expect(read('luchi 4ta r alur dom')).toEqual([['puri', 88], ['dum_aloo', 150]]);
    expect(read('dal bhaat aloo bhaja')).toEqual([['dal', 150], ['rice', 250], ['aloo_bhaja', 80]]);
  });

  it('reads Bengali script, with Bengali digits', () => {
    expect(read('দুটো রুটি আর ডিমের ডালনা')).toEqual([['roti', 80], ['egg_curry', 120]]);
    expect(read('৩টে লুচি')).toEqual([['puri', 66]]);
    // "ডালনা" is a dish style, not dal.
    expect(read('পটলের ডালনা')).toEqual([['potol', 120]]);
  });

  it('reads Hindi in Devanagari and Roman', () => {
    expect(read('दो रोटी, दाल और एक कटोरी दही')).toEqual([['roti', 80], ['dal', 150], ['curd', 100]]);
    expect(read('do roti aur aloo gobi ki sabzi')).toEqual([['roti', 80], ['aloo_gobi', 150]]);
  });

  it('handles units, halves, sizes and amounts after the food', () => {
    expect(read('half plate chicken biryani')).toEqual([['chicken_biryani', 175]]);
    expect(read('1 scoop whey with 1 glass milk')).toEqual([['whey', 32], ['milk', 250]]);
    expect(read('chicken breast 200g')).toEqual([['chicken_breast', 200]]);
    expect(read('boro bati doi chire')).toEqual([['doi_chire', 325]]);
    expect(read('6 phuchka')).toEqual([['phuchka', 108]]);
  });

  it('prefers the longer dish name and does not match inside words', () => {
    expect(read('aloo paratha')).toEqual([['aloo_paratha', 120]]);
    expect(read('boiled potato')).toEqual([['aloo_sabzi', 150]]);
    expect(parseMeal('boiled potato').items.some(i => i.foodId === 'oil')).toBe(false);
    expect(read('eggplant')).toEqual([['baingan_bharta', 150]]);
  });

  it('knows chilka and chilla, with tea', () => {
    expect(read('2 chilka with tea')).toEqual([['chilka_roti', 120], ['tea', 120]]);
    expect(read('2 besan chilla')).toEqual([['besan_chilla', 140]]);
    expect(read('3 cheela and 1 cup chai')).toEqual([['besan_chilla', 210], ['tea', 120]]);
    expect(parseMeal('2 chilka with tea').unknownWords).toEqual([]);
  });

  it('corrects small spelling mistakes', () => {
    expect(read('200g chiken breast')).toEqual([['chicken_breast', 200]]);
    expect(read('100 g panner')).toEqual([['paneer', 100]]);
    expect(read('2 chapatti')).toEqual([['roti', 80]]);
    expect(read('bhat dal')).toEqual([['rice', 250], ['dal', 150]]);
  });

  it('does not force unknown foods into a wrong match', () => {
    expect(correctSpelling('quinoa bowl').fixes).toEqual([]);
    expect(correctSpelling('with lots of masala').fixes).toEqual([]);
  });

  it('reports what it could not read', () => {
    const m = parseMeal('2 roti and quinoa bowl');
    expect(m.items.map(i => i.foodId)).toEqual(['roti']);
    expect(m.unmatched).toEqual(['quinoa bowl']);
    expect(parseMeal('eggplant parmesan').unknownWords).toEqual(['parmesan']);
  });

  it('adds up the items', () => {
    const t = mealTotals(parseMeal('2 roti, dal').items);
    expect(t.calories).toBe(211 + 156);
  });
});

describe('itemsFromAi', () => {
  it('uses the table for known keys and checks the rest', () => {
    const items = itemsFromAi([
      { key: 'roti', name: 'Roti', amount: '3 rotis', grams: 120, calories: 999, protein: 0, carbs: 0, fats: 0 },
      { key: null, name: 'Quinoa', amount: '1 bowl', grams: 185, calories: 900, protein: 8, carbs: 39, fats: 3.5 },
      { key: 'not_a_key', name: 'Mystery', grams: 0, calories: 100, protein: 1, carbs: 1, fats: 1 },
    ]);
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({ foodId: 'roti', grams: 120, calories: 317 });
    expect(items[1].calories).toBe(Math.round(8 * 4 + 39 * 4 + 3.5 * 9));
  });
});

describe('analyzeFoodFromName', () => {
  it('lists each item with its calories', () => {
    const r = analyzeFoodFromName('2 roti, dal')!;
    expect(r.detectedItems).toEqual(['Roti / chapati · 2 pcs (80 g) · 211 kcal', 'Dal (toor / masoor) · 1 katori (150 g) · 156 kcal']);
    expect(r.calories).toBe(367);
  });
});

describe('extractJson', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { extractJson } = require('../../services/nutritionAiService');
  it('reads plain, fenced and wrapped JSON', () => {
    expect(extractJson('{"a":1}')).toEqual({ a: 1 });
    expect(extractJson('```json\n{"a":2}\n```')).toEqual({ a: 2 });
    expect(extractJson('Here you go: {"a":3} hope it helps')).toEqual({ a: 3 });
  });
});
