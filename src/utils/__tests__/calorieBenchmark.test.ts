import { mealTotals, parseMeal } from '../mealParser';

// Reference: typical home portions (IFCT 2017 / standard Indian serving tables), kcal.
const CASES: [string, number][] = [
  ['2 roti', 210], ['1 katori dal', 150], ['1 plate rice', 260], ['2 boiled eggs', 155],
  ['100g chicken breast', 165], ['1 banana', 105], ['1 cup tea with milk and sugar', 70], ['1 samosa', 260],
  ['2 idli with sambar', 230], ['1 masala dosa', 375], ['100g paneer', 290], ['1 plate poha', 270],
  ['1 maggi', 330], ['sattu 50gm with water', 200], ['1 glass milk', 150], ['4 luchi and alur dom', 560],
  ['1 plate chicken biryani', 600], ['1 bowl curd', 95], ['2 paratha', 360], ['1 apple', 95],
  ['1 plate bhaat, dal, macher jhol', 610], ['3 rasgulla', 400], ['1 scoop whey', 120], ['10 almonds', 70],
  ['2 roti, dal and sabzi', 470], ['chicken thali', 900], ['1 plate chole bhature', 650], ['1 vada pav', 300],
  ['2 aloo paratha with curd', 600], ['1 bowl oats with milk', 250],
];

it('typed meals land near standard calorie values', () => {
  const rows: string[] = [];
  let within20 = 0, within30 = 0, unknown = 0, absErr = 0, counted = 0;
  for (const [text, ref] of CASES) {
    const p = parseMeal(text);
    const kcal = Math.round(mealTotals(p.items).calories);
    const miss = p.unmatched.length || p.unknownWords.length || !p.items.length;
    const err = ref ? ((kcal - ref) / ref) * 100 : 0;
    if (!p.items.length) unknown++;
    else { counted++; absErr += Math.abs(err); if (Math.abs(err) <= 20) within20++; if (Math.abs(err) <= 30) within30++; }
    rows.push(`${text.padEnd(34)} app ${String(kcal).padStart(4)}  ref ${String(ref).padStart(4)}  ${p.items.length ? (err >= 0 ? '+' : '') + err.toFixed(0) + '%' : 'NOT FOUND'}${miss ? '  (partly unknown: ' + [...p.unmatched, ...p.unknownWords].join(', ') + ')' : ''}  [${p.items.map(i => i.name + ' ' + i.amount).join('; ')}]`);
  }
  rows.push(`\nfound ${counted}/${CASES.length}; within ±20%: ${within20}; within ±30%: ${within30}; avg error ${(absErr / Math.max(1, counted)).toFixed(0)}%`);
  // Average error across these common meals stays low, and almost none is far off.
  if (absErr / counted >= 12 || within30 < CASES.length - 1) console.log(rows.join('\n'));
  expect(absErr / counted).toBeLessThan(12);
  expect(within30).toBeGreaterThanOrEqual(CASES.length - 1);
});
