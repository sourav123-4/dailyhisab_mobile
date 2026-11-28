import { copyMealsToDay, recentMeals } from '../meals';
import type { FoodMealLog } from '../../types/fitness';

const meal = (id: string, date: string, name: string, portion = '1 serving'): FoodMealLog => ({
  id, date, name, portion, mealType: 'lunch', calories: 400, protein: 20, carbs: 50, fats: 10, timestamp: '13:00',
});

describe('recentMeals', () => {
  const meals = [
    meal('meal_1', '2026-11-25', 'Dal roti'),
    meal('meal_3', '2026-11-27', 'Dal Roti '),
    meal('meal_2', '2026-11-26', 'Eggs', '4 eggs'),
    meal('meal_4', '2026-11-28', 'Oats'),
  ];

  it('lists each meal once, newest first', () => {
    expect(recentMeals(meals).map(m => m.id)).toEqual(['meal_4', 'meal_3', 'meal_2']);
  });

  it('leaves out meals already on the chosen day', () => {
    expect(recentMeals(meals, 8, '2026-11-28').map(m => m.name)).toEqual(['Dal Roti ', 'Eggs']);
  });

  it('respects the limit', () => {
    expect(recentMeals(meals, 1)).toHaveLength(1);
  });
});

describe('copyMealsToDay', () => {
  it('moves copies to the new day with new, unique ids', () => {
    const copies = copyMealsToDay([meal('a', '2026-11-27', 'Dal'), meal('b', '2026-11-27', 'Rice')], '2026-11-28', 99);
    expect(copies.map(m => [m.id, m.date])).toEqual([['meal_99_0', '2026-11-28'], ['meal_99_1', '2026-11-28']]);
  });
});
