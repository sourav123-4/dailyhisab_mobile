import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { localDateISO } from '../utils/date';

/**
 * Today's date (YYYY-MM-DD) that updates when the day changes, also while the app stays open
 * overnight or comes back from the background.
 */
export function useTodayISO() {
  const [today, setToday] = useState(localDateISO);
  useEffect(() => {
    const refresh = () => setToday(prev => {
      const now = localDateISO();
      return now === prev ? prev : now;
    });
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    const timer = setInterval(refresh, 60 * 1000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, []);
  return today;
}
