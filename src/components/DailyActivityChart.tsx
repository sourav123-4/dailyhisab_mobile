import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { TouchableOpacity } from './Touchable';
import { Transaction } from '../types';
import { money } from './UI';
import { AppTheme, useAppTheme } from '../theme/appTheme';
import { localDateISO } from '../utils/date';

type Mode = 'expense' | 'investment' | 'income' | 'emi';

// EMIs are counted the same way the Hisab page counts them, so both screens always agree.
const isEmi = (t: Transaction) => t.type === 'emi' || t.category?.trim().toLowerCase() === 'emi';

const MODES: { id: Mode; label: string; verb: string; color: (t: AppTheme) => string; match: (t: Transaction) => boolean }[] = [
  { id: 'expense', label: 'Spent', verb: 'spent', color: t => t.danger, match: t => t.type === 'expense' && !isEmi(t) },
  { id: 'investment', label: 'Invested', verb: 'invested', color: t => t.primary, match: t => t.type === 'investment' },
  { id: 'income', label: 'Income', verb: 'received', color: t => t.success, match: t => t.type === 'income' },
  { id: 'emi', label: 'EMI', verb: 'paid in EMIs', color: t => t.warning, match: isEmi },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const CHART_HEIGHT = 132;

/** ₹850, ₹1.2k, ₹1.5L: short enough for chart labels. */
function compact(amount: number, currency: string) {
  const a = Math.round(amount);
  if (a >= 100000) return `${currency}${(a / 100000).toFixed(a % 100000 === 0 ? 0 : 1)}L`;
  if (a >= 1000) return `${currency}${(a / 1000).toFixed(a % 1000 === 0 ? 0 : 1)}k`;
  return `${currency}${a}`;
}

/** A round chart top: the largest value scaled up to 1, 2, 2.5 or 5 × a power of ten. */
function niceMax(v: number) {
  if (v <= 0) return 0;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

/**
 * Day-by-day bars for one month: how much was spent, invested, received or paid in EMIs on each
 * day. Tapping a day selects it and shows its total; "View" opens the Hisab page for that date.
 */
export function DailyActivityChart({
  transactions,
  month,
  currency,
  onOpenDay,
}: {
  /** Transactions of `month` (YYYY-MM). */
  transactions: Transaction[];
  month: string;
  currency: string;
  onOpenDay?: (dateISO: string, typeName?: string) => void;
}) {
  const theme = useAppTheme();
  const [mode, setMode] = useState<Mode>('expense');
  const [selected, setSelected] = useState<number | null>(null);
  const active = MODES.find(m => m.id === mode)!;
  const color = active.color(theme);
  const cur = (currency || '₹').trim();

  const [year, monthNum] = month.split('-').map(Number);
  const daysInMonth = new Date(year, monthNum, 0).getDate();
  const today = localDateISO();
  const todayDay = today.startsWith(month) ? Number(today.slice(8, 10)) : null;
  const dateOf = (day: number) => `${month}-${String(day).padStart(2, '0')}`;
  const label = (day: number) => `${day} ${MONTHS[monthNum - 1]}`;

  const { perDay, counts, total, maxDay, activeDays } = useMemo(() => {
    const sums = Array(daysInMonth).fill(0);
    const n = Array(daysInMonth).fill(0);
    transactions.forEach(t => {
      if (!t.date || !active.match(t)) return;
      const day = Number(t.date.slice(8, 10));
      if (day >= 1 && day <= daysInMonth) {
        sums[day - 1] += Number(t.amount || 0);
        n[day - 1] += 1;
      }
    });
    let max = -1;
    sums.forEach((v, i) => {
      if (v > 0 && (max < 0 || v > sums[max])) max = i;
    });
    return {
      perDay: sums,
      counts: n,
      total: sums.reduce((a, b) => a + b, 0),
      maxDay: max >= 0 ? max + 1 : null,
      activeDays: sums.filter(v => v > 0).length,
    };
  }, [transactions, active, daysInMonth]);

  const peak = maxDay ? perDay[maxDay - 1] : 0;
  const top = niceMax(peak);
  const daysSoFar = todayDay ?? daysInMonth;
  const average = daysSoFar > 0 ? total / daysSoFar : 0;
  const sel = selected && selected <= daysInMonth ? selected : null;

  const showLabel = (day: number) =>
    day === todayDay || ((day === 1 || day % 5 === 0) && (todayDay === null || Math.abs(day - todayDay) > 1));

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.borderSoft }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: theme.text }]}>Day by day</Text>
          <Text style={[styles.sub, { color: theme.subtle }]}>
            {MONTHS[monthNum - 1]} {year}
          </Text>
        </View>
        <View style={styles.totalBox}>
          <Text style={[styles.total, { color: theme.text }]} numberOfLines={1} adjustsFontSizeToFit>
            {money(total, currency)}
          </Text>
          <Text style={[styles.sub, { color }]}>{active.verb} this month</Text>
        </View>
      </View>

      {/* Segmented switch */}
      <View style={[styles.segment, { backgroundColor: theme.surfaceAlt }]}>
        {MODES.map(m => {
          const on = m.id === mode;
          const c = m.color(theme);
          return (
            <TouchableOpacity
              key={m.id}
              onPress={() => {
                setMode(m.id);
                setSelected(null);
              }}
              activeOpacity={0.8}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={[styles.segItem, on && [styles.segItemOn, { backgroundColor: theme.surface }]]}
            >
              <View style={[styles.segDot, { backgroundColor: c, opacity: on ? 1 : 0.5 }]} />
              <Text style={[styles.segText, { color: on ? theme.text : theme.muted }]}>{m.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Chart */}
      <View style={styles.chart}>
        <View style={styles.plot}>
          {/* grid: top, middle, baseline, with amounts on the right */}
          {top > 0
            ? [1, 0.5].map(f => (
                <View key={f} pointerEvents="none" style={[styles.grid, { bottom: f * CHART_HEIGHT, borderColor: theme.borderSoft }]}>
                  <Text style={[styles.gridText, { color: theme.subtle, backgroundColor: theme.surface }]}>{compact(top * f, cur)}</Text>
                </View>
              ))
            : null}
          <View pointerEvents="none" style={[styles.baseline, { backgroundColor: theme.border }]} />
          {average > 0 && top > 0 ? (
            <View pointerEvents="none" style={[styles.avgLine, { bottom: (average / top) * CHART_HEIGHT, borderColor: color }]} />
          ) : null}

          <View style={styles.bars}>
            {perDay.map((value, i) => {
              const day = i + 1;
              const isFuture = todayDay !== null && day > todayDay;
              const isSel = day === sel;
              const h = top > 0 && value > 0 ? Math.max(4, (value / top) * CHART_HEIGHT) : 0;
              return (
                <TouchableOpacity
                  key={day}
                  style={styles.slot}
                  activeOpacity={0.6}
                  onPress={() => setSelected(isSel ? null : day)}
                  accessibilityLabel={`${label(day)}: ${money(value, currency)}`}
                >
                  {isSel ? <View style={[styles.selCol, { backgroundColor: theme.primarySoft }]} /> : null}
                  {h > 0 ? (
                    <View
                      style={[
                        styles.bar,
                        { height: h, backgroundColor: color, opacity: sel && !isSel ? 0.35 : day === maxDay || isSel ? 1 : 0.75 },
                      ]}
                    />
                  ) : (
                    <View style={[styles.emptyDot, { backgroundColor: theme.subtle, opacity: isFuture ? 0.2 : 0.45 }]} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={styles.labels}>
          {perDay.map((_, i) => {
            const day = i + 1;
            const isToday = day === todayDay;
            return (
              <View key={day} style={styles.labelSlot}>
                <Text
                  style={[styles.dayLabel, { color: isToday ? theme.primary : theme.subtle, fontWeight: isToday ? '800' : '600' }]}
                  numberOfLines={1}
                >
                  {showLabel(day) ? day : ''}
                </Text>
                {isToday ? <View style={[styles.todayDot, { backgroundColor: theme.primary }]} /> : null}
              </View>
            );
          })}
        </View>
      </View>

      {/* Selected day */}
      {sel ? (
        <View style={[styles.selBox, { backgroundColor: theme.surfaceAlt }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.selDate, { color: theme.muted }]}>{label(sel)}</Text>
            <Text style={[styles.selValue, { color: theme.text }]}>
              {perDay[sel - 1] > 0
                ? `${money(perDay[sel - 1], currency)} · ${counts[sel - 1]} ${counts[sel - 1] === 1 ? 'entry' : 'entries'}`
                : `Nothing ${active.verb}`}
            </Text>
          </View>
          {perDay[sel - 1] > 0 ? (
            <TouchableOpacity
              onPress={() => onOpenDay?.(dateOf(sel), mode)}
              style={[styles.viewBtn, { backgroundColor: theme.primary }]}
              activeOpacity={0.8}
            >
              <Text style={[styles.viewText, { color: theme.primaryText }]}>View ›</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : average > 0 ? (
        <View style={styles.legend}>
          <View style={[styles.legendDash, { borderColor: color }]} />
          <Text style={[styles.legendText, { color: theme.subtle }]}>
            Average {money(Math.round(average), currency)} a day · tap a bar for that day
          </Text>
        </View>
      ) : null}

      {/* Summary */}
      <View style={[styles.stats, { borderTopColor: theme.borderSoft }]}>
        <TouchableOpacity style={styles.stat} disabled={!maxDay} onPress={() => maxDay && setSelected(maxDay)} activeOpacity={0.7}>
          <Text style={[styles.statLabel, { color: theme.subtle }]}>Biggest day</Text>
          <Text style={[styles.statValue, { color: maxDay ? color : theme.muted }]} numberOfLines={1}>
            {maxDay ? money(peak, currency) : '—'}
          </Text>
          <Text style={[styles.statSub, { color: theme.muted }]}>{maxDay ? label(maxDay) : `nothing ${active.verb}`}</Text>
        </TouchableOpacity>
        <View style={[styles.statDivider, { backgroundColor: theme.borderSoft }]} />
        <View style={styles.stat}>
          <Text style={[styles.statLabel, { color: theme.subtle }]}>Daily average</Text>
          <Text style={[styles.statValue, { color: theme.text }]} numberOfLines={1}>
            {money(Math.round(average), currency)}
          </Text>
          <Text style={[styles.statSub, { color: theme.muted }]}>over {daysSoFar} days</Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: theme.borderSoft }]} />
        <View style={styles.stat}>
          <Text style={[styles.statLabel, { color: theme.subtle }]}>Active days</Text>
          <Text style={[styles.statValue, { color: theme.text }]}>
            {activeDays}
            <Text style={[styles.statOf, { color: theme.muted }]}> / {daysSoFar}</Text>
          </Text>
          <Text style={[styles.statSub, { color: theme.muted }]}>with entries</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, padding: 16, marginBottom: 16 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  title: { fontSize: 17, fontWeight: '800', letterSpacing: -0.2 },
  sub: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  totalBox: { alignItems: 'flex-end', maxWidth: '55%' },
  total: { fontSize: 20, fontWeight: '800', letterSpacing: -0.4, fontVariant: ['tabular-nums'] },
  segment: { flexDirection: 'row', borderRadius: 12, padding: 3, marginTop: 14 },
  segItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 8, borderRadius: 10 },
  segItemOn: { shadowColor: '#101828', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  segDot: { width: 7, height: 7, borderRadius: 4 },
  segText: { fontSize: 12.5, fontWeight: '700' },
  chart: { marginTop: 18 },
  plot: { height: CHART_HEIGHT, justifyContent: 'flex-end' },
  grid: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1, borderStyle: 'dashed' },
  gridText: { position: 'absolute', right: 0, top: -8, fontSize: 10, fontWeight: '700', paddingLeft: 4 },
  baseline: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 1 },
  avgLine: { position: 'absolute', left: 0, right: 30, borderTopWidth: 1.5, borderStyle: 'dashed', opacity: 0.7 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', height: CHART_HEIGHT, paddingRight: 30 },
  slot: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end' },
  selCol: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, borderRadius: 4 },
  bar: { width: '62%', maxWidth: 10, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  emptyDot: { width: 3, height: 3, borderRadius: 2, marginBottom: 2 },
  labels: { flexDirection: 'row', marginTop: 6, paddingRight: 30 },
  labelSlot: { flex: 1, alignItems: 'center' },
  dayLabel: { fontSize: 10, textAlign: 'center', width: 24 },
  todayDot: { width: 4, height: 4, borderRadius: 2, marginTop: 2 },
  selBox: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, marginTop: 12 },
  selDate: { fontSize: 11.5, fontWeight: '700' },
  selValue: { fontSize: 15, fontWeight: '800', marginTop: 1 },
  viewBtn: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  viewText: { fontSize: 13, fontWeight: '800' },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  legendDash: { width: 16, borderTopWidth: 1.5, borderStyle: 'dashed' },
  legendText: { fontSize: 11.5, fontWeight: '600' },
  stats: { flexDirection: 'row', marginTop: 14, paddingTop: 14, borderTopWidth: 1 },
  stat: { flex: 1, minWidth: 0 },
  statDivider: { width: 1, marginHorizontal: 10 },
  statLabel: { fontSize: 11, fontWeight: '700' },
  statValue: { fontSize: 16, fontWeight: '800', marginTop: 3, fontVariant: ['tabular-nums'] },
  statOf: { fontSize: 12, fontWeight: '600' },
  statSub: { fontSize: 11, fontWeight: '500', marginTop: 1 },
});
