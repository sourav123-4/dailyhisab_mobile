import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { useHisabSelector } from '../navigation/HisabAppContext';
import { useFitnessApp } from '../navigation/FitnessAppContext';
import { useAppTheme } from '../theme/appTheme';
import { useTodayISO } from '../hooks/useTodayISO';
import { formatMoney } from '../utils/money';

/**
 * Today at a glance for the app you are in: Daily Hisab shows the money spent, TitanFit shows the
 * calories, protein and today's workout.
 */
export function WellthTodayCard({ mode, style }: { mode: 'hisab' | 'fitness'; style?: StyleProp<ViewStyle> }) {
  const theme = useAppTheme();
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
  const entriesToday = useHisabSelector(app => app.state.transactions.filter(t => t.date === todayISO).length);
  const { profile, weeklySplit, totalConsumedCalories, totalConsumedProtein, workoutHistory } = useFitnessApp();

  const todaySplit = weeklySplit.find(d => d.dayIndex === new Date().getDay());
  const trainedToday = profile.lastWorkoutDate === todayISO || workoutHistory.some(w => w.date === todayISO && w.isCompleted);
  const workoutLine = trainedToday
    ? 'Workout done ✓'
    : !todaySplit || todaySplit.isRestDay || !todaySplit.exerciseIds.length
      ? 'Rest day'
      : `${todaySplit.splitTitle} today`;

  // Each app shows its own day: Daily Hisab the money, TitanFit the food and training.
  if (mode === 'hisab') {
    return (
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.borderSoft }, style]}>
        <Text style={[styles.label, { color: theme.subtle }]}>💰 MONEY TODAY</Text>
        <View style={styles.row}>
          <View style={styles.col}>
            <Text style={[styles.value, { color: theme.text }]} numberOfLines={1} adjustsFontSizeToFit>
              {formatMoney(spentToday, currency)}
            </Text>
            <Text style={[styles.sub, { color: theme.muted }]}>spent today · {entriesToday} {entriesToday === 1 ? 'entry' : 'entries'}</Text>
          </View>
          <View style={[styles.divider, { backgroundColor: theme.borderSoft }]} />
          <View style={styles.col}>
            <Text style={[styles.value, { color: theme.text }]} numberOfLines={1} adjustsFontSizeToFit>
              {formatMoney(spentMonth, currency)}
            </Text>
            <Text style={[styles.sub, { color: theme.muted }]}>spent this month</Text>
          </View>
        </View>
      </View>
    );
  }

  const kcalPct = profile.targetCalories ? Math.min(1, totalConsumedCalories / profile.targetCalories) : 0;
  const proteinPct = profile.targetProteinGrams ? Math.min(1, totalConsumedProtein / profile.targetProteinGrams) : 0;
  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.borderSoft }, style]}>
      <View style={styles.headRow}>
        <Text style={[styles.label, { color: theme.subtle }]}>💪 FITNESS TODAY</Text>
        <Text style={[styles.workout, { color: theme.primary }]} numberOfLines={1}>{profile.onboarded ? workoutLine : ''}</Text>
      </View>
      {profile.onboarded ? (
        <View style={styles.row}>
          {[
            { label: 'Calories', value: `${totalConsumedCalories}`, target: `/ ${profile.targetCalories} kcal`, pct: kcalPct },
            { label: 'Protein', value: `${Math.round(totalConsumedProtein)}`, target: `/ ${profile.targetProteinGrams} g`, pct: proteinPct },
          ].map((m, i) => (
            <React.Fragment key={m.label}>
              {i > 0 ? <View style={[styles.divider, { backgroundColor: theme.borderSoft }]} /> : null}
              <View style={styles.col}>
                <Text style={[styles.value, { color: theme.text }]} numberOfLines={1}>
                  {m.value} <Text style={[styles.unit, { color: theme.muted }]}>{m.target}</Text>
                </Text>
                <Text style={[styles.sub, { color: theme.muted }]}>{m.label}</Text>
                <View style={[styles.track, { backgroundColor: theme.surfaceAlt }]}>
                  <View style={[styles.fill, { width: `${Math.round(m.pct * 100)}%`, backgroundColor: theme.primary }]} />
                </View>
              </View>
            </React.Fragment>
          ))}
        </View>
      ) : (
        <Text style={[styles.sub, { color: theme.muted }]}>Set up your workout and food plan to see your day here.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  row: { flexDirection: 'row', marginTop: 8 },
  col: { flex: 1, minWidth: 0 },
  divider: { width: 1, marginHorizontal: 14 },
  label: { fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  workout: { fontSize: 12, fontWeight: '700', flexShrink: 1 },
  value: { fontSize: 20, fontWeight: '800', fontVariant: ['tabular-nums'] },
  unit: { fontSize: 12, fontWeight: '600' },
  sub: { fontSize: 12, marginTop: 2 },
  track: { height: 5, borderRadius: 3, marginTop: 8, overflow: 'hidden' },
  fill: { height: 5, borderRadius: 3 },
});
