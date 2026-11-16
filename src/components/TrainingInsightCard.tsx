import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../theme/appTheme';
import { WorkoutSession, WorkoutSplitDay } from '../types/fitness';
import { localDateISO } from '../utils/date';
import { ProgressRing } from './ProgressRing';

const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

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
  const change = data.lastMinutes ? Math.round(((data.minutes - data.lastMinutes) / data.lastMinutes) * 100) : null;

  const shortTitle = (title?: string) => (title || '').replace(/&.*$/, '').trim().split(/\s+/)[0] || '';
  const progress = data.plannedTotal ? data.doneTotal / data.plannedTotal : 0;
  const volumeText = data.volume >= 1000 ? `${(data.volume / 1000).toFixed(1)} t` : `${Math.round(data.volume)} kg`;

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.borderSoft }]}>
      <Text style={[styles.title, { color: theme.text }]}>Training this week</Text>

      {/* Ring + summary */}
      <View style={styles.top}>
        <ProgressRing size={104} stroke={11} progress={progress} color={progress >= 1 ? theme.success : theme.primary} track={theme.surfaceAlt}>
          <Text style={[styles.ringValue, { color: theme.text }]}>
            {data.doneTotal}
            <Text style={[styles.ringOf, { color: theme.subtle }]}>/{data.plannedTotal}</Text>
          </Text>
          <Text style={[styles.ringLabel, { color: theme.subtle }]}>workouts</Text>
        </ProgressRing>
        <View style={styles.summary}>
          <View style={[styles.statusPill, { backgroundColor: toneColor }]}>
            <Text style={styles.statusPillText}>{label}</Text>
          </View>
          <Text style={[styles.statusText, { color: theme.text }]}>{message}</Text>
          <Text style={[styles.meta, { color: theme.muted }]}>
            {data.minutes} min · {volumeText} lifted
            {change === null ? '' : ' · '}
            {change === null ? null : (
              <Text style={{ color: change >= 0 ? theme.success : theme.danger, fontWeight: '800' }}>
                {change >= 0 ? '▲' : '▼'} {Math.abs(change)}% vs last week
              </Text>
            )}
          </Text>
        </View>
      </View>

      {/* Day circles */}
      <View style={[styles.days, { borderTopColor: theme.borderSoft }]}>
        {data.days.map((d, i) => {
          const isToday = i === todayIndex;
          let circle: React.ReactNode;
          if (d.state === 'done' || d.state === 'extra') {
            circle = (
              <View style={[styles.circle, { backgroundColor: theme.success, borderColor: theme.success }]}>
                <Text style={styles.circleMark}>✓</Text>
              </View>
            );
          } else if (d.state === 'missed') {
            circle = (
              <View style={[styles.circle, { backgroundColor: theme.danger, borderColor: theme.danger }]}>
                <Text style={styles.circleMark}>✕</Text>
              </View>
            );
          } else if (d.state === 'today') {
            circle = (
              <View style={[styles.circle, { borderColor: theme.primary, backgroundColor: theme.primarySoft }]}>
                <View style={[styles.todayDot, { backgroundColor: theme.primary }]} />
              </View>
            );
          } else if (d.state === 'planned') {
            circle = <View style={[styles.circle, { borderColor: theme.border }]} />;
          } else {
            circle = (
              <View style={styles.circleRest}>
                <View style={[styles.restDot, { backgroundColor: theme.border }]} />
              </View>
            );
          }
          return (
            <View key={d.iso} style={styles.dayCol}>
              <Text style={[styles.dayName, { color: isToday ? theme.primary : theme.muted, fontWeight: isToday ? '800' : '700' }]}>{d.label}</Text>
              {circle}
              <Text style={[styles.dayTitle, { color: d.planned ? theme.text : theme.subtle }]} numberOfLines={1}>
                {d.planned ? shortTitle(d.plan?.splitTitle) : 'rest'}
              </Text>
              <Text style={[styles.dayMin, { color: theme.subtle }]} numberOfLines={1}>{d.minutes ? `${d.minutes}m` : ' '}</Text>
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
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, borderWidth: 1, padding: 16, marginBottom: 14 },
  title: { fontSize: 16, fontWeight: '800', marginBottom: 12 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  ringValue: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  ringOf: { fontSize: 15, fontWeight: '700' },
  ringLabel: { fontSize: 11, fontWeight: '700', marginTop: -2 },
  summary: { flex: 1, gap: 6 },
  statusPill: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  statusPillText: { color: '#ffffff', fontSize: 11.5, fontWeight: '800' },
  statusText: { fontSize: 13, lineHeight: 18, fontWeight: '600' },
  meta: { fontSize: 12, fontWeight: '600' },
  days: { flexDirection: 'row', marginTop: 16, paddingTop: 14, borderTopWidth: 1 },
  dayCol: { flex: 1, alignItems: 'center' },
  dayName: { fontSize: 11.5, marginBottom: 6 },
  circle: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  circleMark: { color: '#ffffff', fontSize: 15, fontWeight: '900' },
  todayDot: { width: 10, height: 10, borderRadius: 5 },
  circleRest: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  restDot: { width: 6, height: 6, borderRadius: 3 },
  dayTitle: { fontSize: 10.5, fontWeight: '700', marginTop: 6, maxWidth: '96%' },
  dayMin: { fontSize: 10, fontWeight: '600', marginTop: 1 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 9, height: 9, borderRadius: 5 },
  legendText: { fontSize: 11, fontWeight: '600' },
});
