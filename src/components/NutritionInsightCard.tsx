import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { TouchableOpacity } from './Touchable';
import { useFitnessApp } from '../navigation/FitnessAppContext';
import { useAppTheme } from '../theme/appTheme';
import { localDateISO } from '../utils/date';
import { ProgressRing } from './ProgressRing';

const MACRO_COLORS = { protein: '#2DB3A6', carbs: '#D9B45A', fats: '#D98AB0' };
const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

type Status = { label: string; tone: 'good' | 'warn' | 'bad' | 'idle'; message: string };

/** Typical Indian portions (approximate values) used to suggest what to eat next. */
const FOODS: { name: string; kcal: number; protein: number; veg: boolean; slots: Slot[] }[] = [
  { name: '2 boiled eggs', kcal: 140, protein: 12, veg: false, slots: ['breakfast', 'snack'] },
  { name: '150 g chicken breast', kcal: 250, protein: 46, veg: false, slots: ['lunch', 'dinner'] },
  { name: '150 g fish curry', kcal: 230, protein: 30, veg: false, slots: ['lunch', 'dinner'] },
  { name: '100 g paneer', kcal: 265, protein: 18, veg: true, slots: ['lunch', 'dinner', 'snack'] },
  { name: '50 g soya chunks (dry)', kcal: 170, protein: 26, veg: true, slots: ['lunch', 'dinner'] },
  { name: '1 bowl dal', kcal: 230, protein: 14, veg: true, slots: ['lunch', 'dinner'] },
  { name: '1 scoop whey in water', kcal: 120, protein: 24, veg: true, slots: ['breakfast', 'snack'] },
  { name: '1 cup curd', kcal: 120, protein: 7, veg: true, slots: ['breakfast', 'lunch', 'snack'] },
  { name: '1 glass milk', kcal: 150, protein: 8, veg: true, slots: ['breakfast', 'snack', 'dinner'] },
  { name: '50 g oats with milk', kcal: 300, protein: 14, veg: true, slots: ['breakfast'] },
  { name: '1 bowl sprouts chaat', kcal: 130, protein: 9, veg: true, slots: ['breakfast', 'snack'] },
  { name: '2 rotis', kcal: 200, protein: 6, veg: true, slots: ['lunch', 'dinner'] },
  { name: '1 plate rice', kcal: 200, protein: 4, veg: true, slots: ['lunch', 'dinner'] },
  { name: '30 g peanuts', kcal: 170, protein: 7, veg: true, slots: ['snack'] },
  { name: '1 banana', kcal: 105, protein: 1, veg: true, slots: ['breakfast', 'snack'] },
];
type Slot = 'breakfast' | 'lunch' | 'snack' | 'dinner';

const slotFor = (hour: number): Slot => (hour < 11 ? 'breakfast' : hour < 16 ? 'lunch' : hour < 19 ? 'snack' : 'dinner');

/** Share of the day's food that would normally be eaten by now (7 am to 10 pm). */
const expectedShare = (now: Date) => {
  const hour = now.getHours() + now.getMinutes() / 60;
  return Math.max(0, Math.min(1, (hour - 7) / 15));
};

/** Two to three foods that best cover what is still missing today. */
function suggestFoods(kcalLeft: number, proteinLeft: number, slot: Slot) {
  if (kcalLeft < 80 && proteinLeft < 8) return [];
  const proteinFirst = proteinLeft * 4 > kcalLeft * 0.3;
  const pool = FOODS.filter(f => f.slots.includes(slot) && f.kcal <= Math.max(kcalLeft, 0) + 120);
  const score = (f: (typeof FOODS)[number]) => (proteinFirst ? f.protein / f.kcal : f.kcal / 300 + f.protein / 60);
  const ranked = [...pool].sort((a, b) => score(b) - score(a));
  const picks: typeof FOODS = [];
  let kcal = 0;
  // One vegetarian and one non-vegetarian choice when both fit, then the next best.
  const firstVeg = ranked.find(f => f.veg);
  const firstNonVeg = ranked.find(f => !f.veg);
  [firstNonVeg, firstVeg, ...ranked].forEach(f => {
    if (!f || picks.includes(f) || picks.length >= 3) return;
    if (kcal + f.kcal > kcalLeft + 150 && picks.length > 0) return;
    picks.push(f);
    kcal += f.kcal;
  });
  return picks;
}

/**
 * Today's food against the targets (with a "where you should be by now" marker), what to eat
 * next, and the last seven days as a chart coloured by how close each day was to the target.
 */
export function NutritionInsightCard({ onLogFood }: { onLogFood: () => void }) {
  const theme = useAppTheme();
  const { profile, meals, totalConsumedCalories, totalConsumedProtein, totalConsumedCarbs, totalConsumedFats } = useFitnessApp();
  const now = new Date();
  const share = expectedShare(now);
  const hourNow = now.getHours();
  const dayKey = localDateISO(now);

  const target = profile.targetCalories || 0;
  const eaten = Math.round(totalConsumedCalories);
  const proteinTarget = profile.targetProteinGrams || 0;
  const protein = Math.round(totalConsumedProtein);

  const status: Status = (() => {
    if (!target) return { label: 'Set targets', tone: 'idle', message: 'Add your weight and goal in Profile to get daily targets.' };
    const expected = target * share;
    if (eaten === 0 && share < 0.12) return { label: 'Not started', tone: 'idle', message: 'Log your breakfast to start tracking today.' };
    if (eaten > target * 1.1) return { label: 'Over target', tone: 'bad', message: `${eaten - target} kcal over today's ${target} kcal. Keep the rest of today light.` };
    if (eaten >= target * 0.92) return { label: 'Target hit', tone: 'good', message: proteinTarget && protein < proteinTarget * 0.9 ? `Calories done. Protein is ${proteinTarget - protein} g short — add a protein-rich snack.` : 'Calories and protein done for today. Well done.' };
    if (eaten < expected * 0.7) {
      return { label: 'Behind', tone: share > 0.6 ? 'bad' : 'warn', message: `You should be near ${Math.round(expected)} kcal by now but have eaten ${eaten}. Eat about ${Math.round(expected - eaten)} kcal soon.` };
    }
    return { label: 'On track', tone: 'good', message: `${Math.max(0, target - eaten)} kcal and ${Math.max(0, proteinTarget - protein)} g protein left for today.` };
  })();

  const toneColor = { good: theme.success, warn: theme.warning, bad: theme.danger, idle: theme.muted }[status.tone];
  const toneSoft = { good: theme.successSoft, warn: theme.warningSoft, bad: theme.dangerSoft, idle: theme.surfaceAlt }[status.tone];

  const suggestions = useMemo(
    () => (target ? suggestFoods(target - eaten, proteinTarget - protein, slotFor(hourNow)) : []),
    [target, eaten, proteinTarget, protein, hourNow]
  );

  // Last 7 days, oldest first; today is the last bar.
  const week = useMemo(() => {
    const [y, m, dd] = dayKey.split('-').map(Number);
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(y, m - 1, dd - (6 - i));
      return { iso: localDateISO(d), letter: DAY_LETTERS[d.getDay()], kcal: 0, protein: 0 };
    });
    const byDate = new Map(days.map(d => [d.iso, d]));
    meals.forEach(m => {
      const day = byDate.get(m.date);
      if (day) {
        day.kcal += m.calories || 0;
        day.protein += m.protein || 0;
      }
    });
    return days;
  }, [meals, dayKey]);

  // Today is still in progress, so the average uses finished days only.
  const logged = week.slice(0, -1).filter(d => d.kcal > 0);
  const avg = logged.length ? Math.round(logged.reduce((s, d) => s + d.kcal, 0) / logged.length) : 0;
  const proteinDays = proteinTarget ? week.filter(d => d.protein >= proteinTarget * 0.9).length : 0;
  const barColor = (kcal: number, isToday: boolean) => {
    if (!kcal) return theme.surfaceAlt;
    if (!target) return theme.primary;
    if (isToday && kcal < target * 0.92) return theme.primary; // still eating today
    const r = kcal / target;
    if (r >= 0.9 && r <= 1.1) return theme.success;
    if (r >= 0.75 && r <= 1.2) return theme.warning;
    return theme.danger;
  };

  const macros = [
    { label: 'Protein', value: totalConsumedProtein, target: profile.targetProteinGrams, color: MACRO_COLORS.protein },
    { label: 'Carbs', value: totalConsumedCarbs, target: profile.targetCarbsGrams, color: MACRO_COLORS.carbs },
    { label: 'Fats', value: totalConsumedFats, target: profile.targetFatsGrams, color: MACRO_COLORS.fats },
  ];
  const pct = (v: number, t: number) => (t > 0 ? Math.min(1, v / t) : 0);

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.borderSoft }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.text }]}>Nutrition today</Text>
        <TouchableOpacity onPress={onLogFood} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={[styles.link, { color: theme.primary }]}>Log food ›</Text>
        </TouchableOpacity>
      </View>

      {/* Status */}
      <View style={[styles.status, { backgroundColor: toneSoft }]}>
        <View style={[styles.statusPill, { backgroundColor: toneColor }]}>
          <Text style={styles.statusPillText}>{status.label}</Text>
        </View>
        <Text style={[styles.statusText, { color: theme.text }]}>{status.message}</Text>
      </View>

      {/* Calories with the "by now" marker */}
      <View style={styles.calRow}>
        <Text style={[styles.calValue, { color: theme.text }]}>{eaten}</Text>
        <Text style={[styles.calTarget, { color: theme.subtle }]}> / {target || '—'} kcal</Text>
        <Text style={[styles.calLeft, { color: theme.muted }]}>{target ? `${Math.max(0, target - eaten)} left` : ''}</Text>
      </View>
      <View style={[styles.track, { backgroundColor: theme.surfaceAlt }]}>
        <View style={[styles.fill, { width: `${pct(eaten, target) * 100}%`, backgroundColor: toneColor }]} />
        {target && share > 0 && share < 1 ? <View style={[styles.marker, { left: `${share * 100}%`, backgroundColor: theme.text }]} /> : null}
      </View>
      {target && share > 0 && share < 1 ? (
        <Text style={[styles.markerNote, { color: theme.subtle }]}>│ = where you should be by now ({Math.round(target * share)} kcal)</Text>
      ) : null}

      {/* Macros */}
      <View style={styles.macroRow}>
        {macros.map(m => (
          <View key={m.label} style={styles.macroCol}>
            <Text style={[styles.macroLabel, { color: theme.subtle }]}>{m.label}</Text>
            <Text style={[styles.macroValue, { color: theme.text }]}>
              {Math.round(m.value)}
              <Text style={{ color: theme.subtle, fontWeight: '600' }}>/{m.target || '—'}g</Text>
            </Text>
            <View style={[styles.trackThin, { backgroundColor: theme.surfaceAlt }]}>
              <View style={[styles.fill, { width: `${pct(m.value, m.target) * 100}%`, backgroundColor: m.color }]} />
              {m.target && share > 0 && share < 1 ? <View style={[styles.markerThin, { left: `${share * 100}%`, backgroundColor: theme.text }]} /> : null}
            </View>
          </View>
        ))}
      </View>

      {/* What to eat next */}
      {suggestions.length ? (
        <View style={[styles.suggestBox, { borderColor: theme.borderSoft }]}>
          <Text style={[styles.suggestTitle, { color: theme.text }]}>
            Eat next ({slotFor(hourNow)}) · {Math.max(0, target - eaten)} kcal, {Math.max(0, proteinTarget - protein)} g protein to go
          </Text>
          {suggestions.map(f => (
            <View key={f.name} style={styles.suggestRow}>
              <View style={[styles.vegDot, { borderColor: f.veg ? theme.success : theme.danger }]}>
                <View style={[styles.vegDotInner, { backgroundColor: f.veg ? theme.success : theme.danger }]} />
              </View>
              <Text style={[styles.suggestName, { color: theme.text }]}>{f.name}</Text>
              <Text style={[styles.suggestMeta, { color: theme.muted }]}>{f.kcal} kcal · {f.protein} g P</Text>
            </View>
          ))}
          <Text style={[styles.suggestNote, { color: theme.subtle }]}>Approximate values. Tap "Log food" after eating.</Text>
        </View>
      ) : null}

      {/* Last 7 days: one ring per day, filled to the share of the calorie target eaten */}
      <View style={styles.chartHead}>
        <Text style={[styles.chartTitle, { color: theme.text }]}>Last 7 days</Text>
        {target ? <Text style={[styles.chartSub, { color: theme.subtle }]}>% of {target} kcal</Text> : null}
      </View>
      <View style={styles.week}>
        {week.map((d, i) => {
          const isToday = i === week.length - 1;
          const ratio = target ? d.kcal / target : 0;
          const color = barColor(d.kcal, isToday);
          return (
            <View key={d.iso} style={styles.weekCol}>
              <Text style={[styles.weekDay, { color: isToday ? theme.primary : theme.muted, fontWeight: isToday ? '800' : '700' }]}>
                {isToday ? 'Today' : d.letter}
              </Text>
              <ProgressRing size={38} stroke={4.5} progress={ratio} color={color} track={theme.surfaceAlt}>
                <Text style={[styles.weekPct, { color: d.kcal ? theme.text : theme.subtle }]}>
                  {d.kcal && target ? `${Math.round(ratio * 100)}` : '–'}
                </Text>
              </ProgressRing>
              <Text style={[styles.weekKcal, { color: theme.subtle }]} numberOfLines={1}>{d.kcal ? `${Math.round(d.kcal)}` : ' '}</Text>
            </View>
          );
        })}
      </View>
      <View style={styles.legend}>
        {[
          { c: theme.success, t: 'On target' },
          { c: theme.warning, t: 'A bit off' },
          { c: theme.danger, t: 'Far off' },
          { c: theme.surfaceAlt, t: 'Not logged' },
        ].map(l => (
          <View key={l.t} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: l.c }]} />
            <Text style={[styles.legendText, { color: theme.muted }]}>{l.t}</Text>
          </View>
        ))}
      </View>
      <Text style={[styles.summary, { color: theme.muted }]}>
        {logged.length
          ? `Average ${avg} kcal on ${logged.length} logged day${logged.length === 1 ? '' : 's'}${target ? ` (${Math.round((avg / target) * 100)}% of target)` : ''}${proteinTarget ? ` · protein target hit on ${proteinDays} of 7 days` : ''}.`
          : eaten
            ? 'Today is the first logged day. Keep logging to see your weekly average.'
            : 'Log your meals to see how your week is going.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, borderWidth: 1, padding: 16, marginBottom: 14 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  title: { fontSize: 16, fontWeight: '800' },
  link: { fontSize: 13, fontWeight: '700' },
  status: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 12, padding: 10, marginBottom: 12 },
  statusPill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  statusPillText: { color: '#ffffff', fontSize: 11.5, fontWeight: '800' },
  statusText: { flex: 1, fontSize: 12.5, lineHeight: 17, fontWeight: '600' },
  calRow: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 8 },
  calValue: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  calTarget: { fontSize: 13, fontWeight: '600' },
  calLeft: { marginLeft: 'auto', fontSize: 12.5, fontWeight: '700' },
  track: { height: 10, borderRadius: 5, overflow: 'visible' },
  trackThin: { height: 6, borderRadius: 3, marginTop: 6, overflow: 'visible' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 5 },
  marker: { position: 'absolute', top: -4, width: 2, height: 18, borderRadius: 1, marginLeft: -1 },
  markerThin: { position: 'absolute', top: -3, width: 2, height: 12, borderRadius: 1, marginLeft: -1, opacity: 0.7 },
  markerNote: { fontSize: 11, marginTop: 6 },
  macroRow: { flexDirection: 'row', gap: 12, marginTop: 14 },
  macroCol: { flex: 1 },
  macroLabel: { fontSize: 11.5, fontWeight: '700' },
  macroValue: { fontSize: 14.5, fontWeight: '800', marginTop: 2 },
  suggestBox: { borderWidth: 1, borderRadius: 14, padding: 12, marginTop: 14 },
  suggestTitle: { fontSize: 13, fontWeight: '800', marginBottom: 8, textTransform: 'none' },
  suggestRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  vegDot: { width: 14, height: 14, borderWidth: 1.5, borderRadius: 3, alignItems: 'center', justifyContent: 'center' },
  vegDotInner: { width: 6, height: 6, borderRadius: 3 },
  suggestName: { flex: 1, fontSize: 13.5, fontWeight: '600' },
  suggestMeta: { fontSize: 12, fontWeight: '600' },
  suggestNote: { fontSize: 11, marginTop: 6 },
  chartHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 18, marginBottom: 10 },
  chartTitle: { fontSize: 14, fontWeight: '800' },
  chartSub: { fontSize: 11.5, fontWeight: '700' },
  week: { flexDirection: 'row' },
  weekCol: { flex: 1, alignItems: 'center' },
  weekDay: { fontSize: 11, marginBottom: 6 },
  weekPct: { fontSize: 10.5, fontWeight: '800' },
  weekKcal: { fontSize: 9.5, fontWeight: '600', marginTop: 4 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 9, height: 9, borderRadius: 3 },
  legendText: { fontSize: 11, fontWeight: '600' },
  summary: { fontSize: 12, lineHeight: 17, marginTop: 8 },
});
