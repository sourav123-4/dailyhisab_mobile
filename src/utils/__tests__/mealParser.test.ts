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

  it('handles egg omelette, whole eggs, and trailing periods cleanly', () => {
    expect(read('2 egg omelette')).toEqual([['omelette', 120]]);
    const whole = parseMeal('3 whole eggs');
    expect(whole.items.map(i => [i.foodId, i.grams])).toEqual([['egg', 150]]);
    expect(whole.unknownWords).toEqual([]);
    expect(read('chicken breast 200g.')).toEqual([['chicken_breast', 200]]);
  });

  it('handles sattu 50gm with water as 50 g powder and 1 glass sattu as drink', () => {
    const dry = parseMeal('sattu 50gm with water');
    expect(dry.unmatched).toEqual([]);
    expect(dry.unknownWords).toEqual([]);
    expect(dry.items).toHaveLength(1);
    expect(dry.items[0]).toMatchObject({ foodId: 'sattu_powder', grams: 50, amount: '50 g', calories: 195 });

    const drink = parseMeal('1 glass sattu');
    expect(drink.items).toHaveLength(1);
    expect(drink.items[0]).toMatchObject({ foodId: 'sattu', grams: 250, amount: '1 glass (250 ml)' });

    const waterOnly = parseMeal('2 glass water');
    expect(waterOnly.items).toHaveLength(1);
    expect(waterOnly.items[0]).toMatchObject({ foodId: 'water', grams: 500, calories: 0 });
  });

  it('handles chikn thali large, bare thali, butter roti, and multi-item human logs', () => {
    const thali = parseMeal('chikn thali large');
    expect(thali.unmatched).toEqual([]);
    expect(thali.unknownWords).toEqual([]);
    expect(thali.items).toHaveLength(1);
    expect(thali.items[0]).toMatchObject({ foodId: 'chicken_thali', grams: 845 });
    expect(thali.items[0].amount).toContain('large');

    const vegThali = parseMeal('1 large thali');
    expect(vegThali.items).toHaveLength(1);
    expect(vegThali.items[0]).toMatchObject({ foodId: 'veg_thali', grams: 780 });

    expect(read('2 butter roti')).toEqual([['butter_roti', 90]]);
    expect(read('1 and half roti')).toEqual([['roti', 60]]);

    const dayLog = parseMeal('sattu 50gm with water, 4 boiled eggs, 1 chikn thali large, 2 butter roti & 1 banana');
    expect(dayLog.unmatched).toEqual([]);
    expect(dayLog.unknownWords).toEqual([]);
    expect(dayLog.items.map(i => [i.foodId, i.grams])).toEqual([
      ['sattu_powder', 50],
      ['egg', 200],
      ['chicken_thali', 845],
      ['butter_roti', 90],
      ['banana', 120],
    ]);
  });
});

describe('itemsFromAi', () => {
  it('uses the table for known keys and checks the rest', () => {
    const items = itemsFromAi([
      { key: 'roti', name: 'Roti', amount: '3 rotis', grams: 120, calories: 999, protein: 0, carbs: 0, fats: 0 },
      { key: null, name: 'Quinoa', amount: '1 bowl', grams: 185, calories: 900, protein: 8, carbs: 39, fats: 3.5 },
      { key: null, name: 'Chicken', amount: '200g', grams: 200, calories: 330, protein: 62, carbs: 0, fats: 7.2 },
      { key: 'not_a_key', name: 'Mystery', grams: 0, calories: 100, protein: 1, carbs: 1, fats: 1 },
    ]);
    expect(items).toHaveLength(3);
    expect(items[0]).toMatchObject({ foodId: 'roti', grams: 120, calories: 317 });
    expect(items[1].calories).toBe(Math.round(8 * 4 + 39 * 4 + 3.5 * 9));
    expect(items[2].amount).toBe('200g');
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
  const { extractJson, analyzeFoodFromImage, analyzeFoodFromText } = require('../../services/nutritionAiService');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const aiProxy = require('../../services/aiProxy');

  it('reads plain, fenced and wrapped JSON', () => {
    expect(extractJson('{"a":1}')).toEqual({ a: 1 });
    expect(extractJson('```json\n{"a":2}\n```')).toEqual({ a: 2 });
    expect(extractJson('Here you go: {"a":3} hope it helps')).toEqual({ a: 3 });
  });

  it('falls back after 503/400, skips thought parts, and normalizes 0..1 confidence', async () => {
    aiProxy.isAiProxyAvailable = () => true;
    aiProxy.geminiGenerateContent
      .mockResolvedValueOnce({ ok: false, status: 503, data: null })
      .mockResolvedValueOnce({ ok: false, status: 400, data: null })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        data: {
          candidates: [{
            content: {
              parts: [
                { thought: true, text: 'Let me think {not json}' },
                { text: JSON.stringify({ isFood: true, name: 'Quinoa Bowl', confidence: 0.92, items: [{ key: null, name: 'Quinoa', amount: '200g', grams: 200, calories: 240, protein: 9, carbs: 42, fats: 4 }] }) },
              ],
            },
          }],
        },
      });
    const res = await analyzeFoodFromImage('file:///meal.jpg', 'abc123');
    expect(res.name).toBe('Quinoa Bowl');
    expect(res.confidenceScore).toBe(92);
    expect(res.items?.[0].amount).toBe('200g');
  });

  it('reports sign-in error on typed food when AI rejects auth', async () => {
    aiProxy.isAiProxyAvailable = () => true;
    aiProxy.geminiGenerateContent.mockResolvedValueOnce({ ok: false, status: 401, data: null });
    await expect(analyzeFoodFromText('quinoa protein bowl')).rejects.toThrow(/sign-in/i);
  });
});
