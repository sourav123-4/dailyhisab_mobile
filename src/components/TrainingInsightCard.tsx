import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../theme/appTheme';
import { WorkoutSession, WorkoutSplitDay } from '../types/fitness';
import { localDateISO } from '../utils/date';

const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const CHART_HEIGHT = 64;

type DayState = 'done' | 'missed' | 'today' | 'planned' | 'rest' | 'extra';

/**
 * This week's training against the plan: a bar per day (minutes trained), days marked done,
 * missed, still to do or rest, a status line and a comparison with last week.
 */
export function TrainingInsightCard({
  weeklySplit,
  workoutHistory,
  planStartDate,
}: {
  weeklySplit: WorkoutSplitDay[];
  workoutHistory: WorkoutSession[];
  /** Days before the plan existed are not counted as planned or missed. */
  planStartDate?: string;
}) {
  const theme = useAppTheme();
  const now = new Date();
  const todayIndex = now.getDay();
  const todayISO = localDateISO(now);

  const data = useMemo(() => {
    const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - todayIndex);
    const isoOf = (offset: number) => localDateISO(new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + offset));
    const completed = workoutHistory.filter(w => w.isCompleted);
    const sumFor = (iso: string) => {
      const sessions = completed.filter(w => String(w.date).slice(0, 10) === iso);
      return {
        minutes: sessions.reduce((s, w) => s + (w.durationMinutes || 0), 0),
        volume: sessions.reduce((s, w) => s + (w.totalVolumeKg || 0), 0),
        sessions: sessions.length,
      };
    };

    const days = DAYS_SHORT.map((label, i) => {
      const iso = isoOf(i);
      const plan = weeklySplit.find(d => d.dayIndex === i);
      const planned = !!plan && !plan.isRestDay && plan.exerciseIds.length > 0 && (!planStartDate || iso >= planStartDate);
      const done = sumFor(iso);
      let state: DayState;
      if (done.sessions > 0) state = planned ? 'done' : 'extra';
      else if (!planned) state = 'rest';
      else if (i < todayIndex) state = 'missed';
      else if (i === todayIndex) state = 'today';
      else state = 'planned';
      return { label, iso, plan, planned, state, ...done };
    });

    const lastWeek = Array.from({ length: 7 }, (_, i) => sumFor(isoOf(i - 7)));
    return {
      days,
      plannedTotal: days.filter(d => d.planned).length,
      plannedSoFar: days.filter((d, i) => d.planned && i <= todayIndex).length,
      doneTotal: days.filter(d => d.state === 'done' || d.state === 'extra').length,
      missed: days.filter(d => d.state === 'missed'),
      minutes: days.reduce((s, d) => s + d.minutes, 0),
      volume: days.reduce((s, d) => s + d.volume, 0),
      lastMinutes: lastWeek.reduce((s, d) => s + d.minutes, 0),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weeklySplit, workoutHistory, todayISO, planStartDate]);

  const today = data.days[todayIndex];
  let tone: 'good' | 'warn' | 'bad' | 'idle' = 'good';
  let label = 'On track';
  let message = '';
  if (!data.plannedTotal) {
    tone = 'idle';
    label = 'No plan';
    message = 'Build a workout plan to track your week.';
  } else if (data.missed.length > 0) {
    tone = data.missed.length >= 2 ? 'bad' : 'warn';
    label = 'Behind';
    message = `Missed ${data.missed.map(d => `${d.label} (${d.plan?.splitTitle || 'workout'})`).join(', ')}. ${today.state === 'today' ? "Do today's workout to catch up." : 'Add a session on a free day to catch up.'}`;
  } else if (today.state === 'today') {
    tone = 'warn';
    label = 'Today pending';
    message = `${today.plan?.splitTitle || 'Workout'} is planned for today and not done yet.`;
  } else if (data.doneTotal >= data.plannedTotal) {
    message = `All ${data.plannedTotal} planned workouts done this week. Great consistency.`;
  } else {
    message = `${data.doneTotal} of ${data.plannedTotal} workouts done. Next: ${data.days.find(d => d.state === 'planned')?.label || 'next week'}.`;
  }

  const toneColor = { good: theme.success, warn: theme.warning, bad: theme.danger, idle: theme.muted }[tone];
  const toneSoft = { good: theme.successSoft, warn: theme.warningSoft, bad: theme.dangerSoft, idle: theme.surfaceAlt }[tone];
  const maxMinutes = Math.max(60, ...data.days.map(d => d.minutes));
  const change = data.lastMinutes ? Math.round(((data.minutes - data.lastMinutes) / data.lastMinutes) * 100) : null;

  const stateStyle = (state: DayState) => {
    switch (state) {
      case 'done':
      case 'extra':
        return { color: theme.success, mark: '✓' };
      case 'missed':
        return { color: theme.danger, mark: '✕' };
      case 'today':
        return { color: theme.primary, mark: '•' };
      case 'planned':
        return { color: theme.border, mark: '' };
      default:
        return { color: theme.surfaceAlt, mark: '' };
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.borderSoft }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.text }]}>Training this week</Text>
        <Text style={[styles.count, { color: theme.text }]}>
          {data.doneTotal}
          <Text style={{ color: theme.subtle, fontWeight: '600' }}>/{data.plannedTotal} done</Text>
        </Text>
      </View>

      <View style={[styles.status, { backgroundColor: toneSoft }]}>
        <View style={[styles.statusPill, { backgroundColor: toneColor }]}>
          <Text style={styles.statusPillText}>{label}</Text>
        </View>
        <Text style={[styles.statusText, { color: theme.text }]}>{message}</Text>
      </View>

      <View style={[styles.chart, { height: CHART_HEIGHT + 40 }]}>
        {data.days.map((d, i) => {
          const s = stateStyle(d.state);
          const h = d.minutes ? Math.max(6, (d.minutes / maxMinutes) * CHART_HEIGHT) : d.planned ? 6 : 3;
          const isToday = i === todayIndex;
          return (
            <View key={d.iso} style={styles.col}>
              <Text style={[styles.value, { color: theme.subtle }]} numberOfLines={1}>{d.minutes ? `${d.minutes}m` : ''}</Text>
              <View
                style={[
                  styles.bar,
                  { height: h, backgroundColor: d.minutes ? s.color : d.state === 'missed' ? theme.dangerSoft : s.color },
                  d.state === 'planned' || d.state === 'today' ? { borderWidth: 1.5, borderColor: s.color, borderStyle: 'dashed', backgroundColor: 'transparent', height: Math.max(h, 14) } : null,
                ]}
              />
              <Text style={[styles.mark, { color: s.color }]}>{s.mark || ' '}</Text>
              <Text style={[styles.day, { color: isToday ? theme.primary : theme.subtle, fontWeight: isToday ? '800' : '600' }]}>{d.label}</Text>
            </View>
          );
        })}
      </View>

      <View style={styles.legend}>
        {[
          { c: theme.success, t: 'Done' },
          { c: theme.danger, t: 'Missed' },
          { c: theme.primary, t: 'Today' },
          { c: theme.border, t: 'Planned' },
        ].map(l => (
          <View key={l.t} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: l.c }]} />
            <Text style={[styles.legendText, { color: theme.muted }]}>{l.t}</Text>
          </View>
        ))}
      </View>

      <Text style={[styles.summary, { color: theme.muted }]}>
        {data.minutes} min trained · {data.volume >= 1000 ? `${(data.volume / 1000).toFixed(1)} t` : `${Math.round(data.volume)} kg`} lifted
        {change === null ? '' : ` · ${change >= 0 ? '+' : ''}${change}% time vs last week`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, borderWidth: 1, padding: 16, marginBottom: 14 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  title: { fontSize: 16, fontWeight: '800' },
  count: { fontSize: 15, fontWeight: '800' },
  status: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 12, padding: 10, marginBottom: 12 },
  statusPill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  statusPillText: { color: '#ffffff', fontSize: 11.5, fontWeight: '800' },
  statusText: { flex: 1, fontSize: 12.5, lineHeight: 17, fontWeight: '600' },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  col: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  value: { fontSize: 9.5, fontWeight: '700', marginBottom: 2 },
  bar: { width: '72%', borderRadius: 6 },
  mark: { fontSize: 12, fontWeight: '900', marginTop: 3, height: 15 },
  day: { fontSize: 11, height: 14 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 8 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 9, height: 9, borderRadius: 3 },
  legendText: { fontSize: 11, fontWeight: '600' },
  summary: { fontSize: 12, lineHeight: 17, marginTop: 8 },
});
