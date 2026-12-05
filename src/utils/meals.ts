import type { FoodMealLog } from '../types/fitness';
import { cmpNatural, cmpStr } from './fastFormat';

const mealKey = (m: Pick<FoodMealLog, 'name' | 'portion'>) =>
  `${(m.name || '').trim().toLowerCase()}|${(m.portion || '').trim().toLowerCase()}`;

/** Newest first: later day first, then later id (ids carry the time they were created). */
const newestFirst = (a: FoodMealLog, b: FoodMealLog) =>
  cmpStr(b.date, a.date) || cmpNatural(String(b.id), String(a.id));

/**
 * The person's own recent meals, one per name and portion, newest first: a quick way to log the
 * same food again. Meals already logged on `excludeDate` are left out.
 */
export function recentMeals(meals: FoodMealLog[], limit = 8, excludeDate?: string): FoodMealLog[] {
  const onDay = new Set(meals.filter(m => m.date === excludeDate).map(mealKey));
  const seen = new Set<string>();
  const out: FoodMealLog[] = [];
  for (const meal of [...meals].sort(newestFirst)) {
    const key = mealKey(meal);
    if (!meal.name?.trim() || seen.has(key) || onDay.has(key)) continue;
    seen.add(key);
    out.push(meal);
    if (out.length >= limit) break;
  }
  return out;
}

/** Copies of `meals` for another day, with new ids. Keeps each meal's time of day. */
export function copyMealsToDay(meals: FoodMealLog[], date: string, now = Date.now()): FoodMealLog[] {
  return meals.map((m, i) => ({ ...m, id: `meal_${now}_${i}`, date }));
}
