import React from 'react';
import { StyleProp, StyleSheet, Text, TouchableOpacity, View, ViewStyle } from 'react-native';
import { useHisabSelector } from '../navigation/HisabAppContext';
import { useFitnessApp } from '../navigation/FitnessAppContext';
import { useAppMode } from '../navigation/AppModeContext';
import { useAppTheme } from '../theme/appTheme';
import { useTodayISO } from '../hooks/useTodayISO';
import { formatMoney } from '../utils/money';

/**
 * Today across both apps on one card: money spent today, and today's food and workout. The half
 * for the other app opens it. Shown at the top of the Hisab dashboard and the TitanFit Today screen.
 */
export function WellthTodayCard({ mode, style }: { mode: 'hisab' | 'fitness'; style?: StyleProp<ViewStyle> }) {
  const theme = useAppTheme();
  const { setAppMode } = useAppMode();
  const todayISO = useTodayISO();
  const currency = useHisabSelector(app => app.state.currency);
  // Selectors return numbers, so this card re-renders only when the totals change.
  const spentToday = useHisabSelector(app =>
    app.state.transactions.reduce(
      (sum, t) => (t.date === todayISO && (t.type === 'expense' || t.type === 'emi') ? sum + (Number(t.amount) || 0) : sum),
      0,
    ),
  );
  const spentMonth = useHisabSelector(app => {
    const month = todayISO.slice(0, 7);
    return app.state.transactions.reduce(
      (sum, t) => ((t.date || '').startsWith(month) && (t.type === 'expense' || t.type === 'emi') ? sum + (Number(t.amount) || 0) : sum),
      0,
    );
  });
  const { profile, weeklySplit, totalConsumedCalories, totalConsumedProtein, workoutHistory } = useFitnessApp();

  const todaySplit = weeklySplit.find(d => d.dayIndex === new Date().getDay());
  const trainedToday = profile.lastWorkoutDate === todayISO || workoutHistory.some(w => w.date === todayISO && w.isCompleted);
  const workoutLine = trainedToday
    ? 'Workout done ✓'
    : !todaySplit || todaySplit.isRestDay || !todaySplit.exerciseIds.length
      ? 'Rest day'
      : `${todaySplit.splitTitle} today`;

  const money = (
    <TouchableOpacity
      style={styles.half}
      activeOpacity={mode === 'hisab' ? 1 : 0.7}
      disabled={mode === 'hisab'}
      onPress={() => setAppMode('hisab')}
      accessibilityRole={mode === 'hisab' ? undefined : 'button'}
      accessibilityLabel={mode === 'hisab' ? undefined : 'Open Daily Hisab'}
    >
      <Text style={[styles.label, { color: theme.subtle }]}>💰 MONEY TODAY</Text>
      <Text style={[styles.value, { color: theme.text }]} numberOfLines={1}>{formatMoney(spentToday, currency)}</Text>
      <Text style={[styles.sub, { color: theme.muted }]} numberOfLines={1}>
        spent · {formatMoney(spentMonth, currency)} this month
      </Text>
      {mode === 'fitness' ? <Text style={[styles.link, { color: theme.primary }]}>Open Hisab ›</Text> : null}
    </TouchableOpacity>
  );

  const fitness = (
    <TouchableOpacity
      style={styles.half}
      activeOpacity={mode === 'fitness' ? 1 : 0.7}
      disabled={mode === 'fitness'}
      onPress={() => setAppMode('fitness')}
      accessibilityRole={mode === 'fitness' ? undefined : 'button'}
      accessibilityLabel={mode === 'fitness' ? undefined : 'Open TitanFit'}
    >
      <Text style={[styles.label, { color: theme.subtle }]}>💪 FITNESS TODAY</Text>
      {profile.onboarded ? (
        <>
          <Text style={[styles.value, { color: theme.text }]} numberOfLines={1}>
            {totalConsumedCalories} <Text style={[styles.unit, { color: theme.muted }]}>/ {profile.targetCalories} kcal</Text>
          </Text>
          <Text style={[styles.sub, { color: theme.muted }]} numberOfLines={1}>
            {totalConsumedProtein} g protein · {workoutLine}
          </Text>
        </>
      ) : (
        <Text style={[styles.sub, { color: theme.muted }]} numberOfLines={2}>Set up your workout and food plan</Text>
      )}
      {mode === 'hisab' ? <Text style={[styles.link, { color: theme.primary }]}>Open TitanFit ›</Text> : null}
    </TouchableOpacity>
  );

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.borderSoft }, style]}>
      {mode === 'hisab' ? money : fitness}
      <View style={[styles.divider, { backgroundColor: theme.borderSoft }]} />
      {mode === 'hisab' ? fitness : money}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 12,
  },
  half: { flex: 1, minWidth: 0 },
  divider: { width: 1, marginHorizontal: 12 },
  label: { fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },
  value: { fontSize: 17, fontWeight: '800', marginTop: 4 },
  unit: { fontSize: 12, fontWeight: '600' },
  sub: { fontSize: 11, marginTop: 2 },
  link: { fontSize: 11, fontWeight: '800', marginTop: 6 },
});
