import React, { useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { TouchableOpacity } from './Touchable';
import { RoutineBuilderModal } from './RoutineBuilderModal';
import { useAppTheme } from '../theme/appTheme';
import { useFitnessApp } from '../navigation/FitnessAppContext';
import { useTodayISO } from '../hooks/useTodayISO';
import type { Routine } from '../types/fitness';
import { daysLabel, estimateMinutes, prescriptionOf, ROUTINE_TEMPLATES, routineForDay } from '../utils/routines';

/**
 * "My routines" on Today: today's routine as a checklist (tick exercises as you go, then mark the
 * day done, or start a full workout to log weights), the person's other routines, and a one-tap
 * ready-made routine to begin with. Every person's routines are their own.
 */
export function RoutinesCard({ onOpenWorkout }: { onOpenWorkout: () => void }) {
  const theme = useAppTheme();
  const todayISO = useTodayISO();
  const {
    routines,
    checkins,
    exercises,
    activeWorkout,
    saveRoutine,
    startRoutine,
    toggleRoutineCheck,
    markRoutineDone,
    undoRoutineDone,
  } = useFitnessApp();
  const [builder, setBuilder] = useState<{ open: boolean; routine: Routine | null; key: number }>({ open: false, routine: null, key: 0 });

  const todayIndex = new Date(`${todayISO}T12:00:00`).getDay();
  const todays = routineForDay(routines, todayIndex);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const current = routines.find(r => r.id === pickedId) || todays || null;
  const check = current ? checkins.find(c => c.id === `${todayISO}|${current.id}`) : undefined;
  const nameOf = useMemo(() => new Map(exercises.map(e => [e.id, e.name])), [exercises]);
  const others = routines.filter(r => r.id !== current?.id);
  const templates = ROUTINE_TEMPLATES.filter(t => !routines.some(r => r.name === t.name));

  // A fresh builder each time, filled from the routine being edited.
  const openBuilder = (routine: Routine | null) => setBuilder(b => ({ open: true, routine, key: b.key + 1 }));

  const start = (r: Routine) => {
    if (activeWorkout) {
      Alert.alert('Workout in progress', 'Finish or resume the workout you already started first.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Resume it', onPress: onOpenWorkout },
      ]);
      return;
    }
    startRoutine(r.id);
    onOpenWorkout();
  };

  const markDone = async (r: Routine) => {
    const session = await markRoutineDone(r.id);
    if (session) {
      Alert.alert('Done for today 💪', `${r.name}: ${session.exercises.length} exercises saved. Your week and streak are updated.`);
    }
  };

  const addTemplate = (t: (typeof ROUTINE_TEMPLATES)[number]) => {
    const saved = saveRoutine({ ...t });
    setPickedId(saved.id);
  };

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.headRow}>
        <Text style={[styles.eyebrow, { color: theme.primary }]}>MY ROUTINES</Text>
        <TouchableOpacity onPress={() => openBuilder(null)} style={[styles.newBtn, { backgroundColor: theme.primarySoft }]} accessibilityLabel="New routine">
          <Text style={[styles.newText, { color: theme.primary }]}>+ New</Text>
        </TouchableOpacity>
      </View>

      {current ? (
        <>
          <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
            {current.name}
          </Text>
          <Text style={[styles.meta, { color: theme.muted }]}>
            {current === todays ? 'Today · ' : ''}
            {current.exerciseIds.length} exercises · ~{estimateMinutes(current.exerciseIds, current.targets, exercises)} min · {daysLabel(current.days)}
          </Text>

          {current.exerciseIds.map(id => {
            const done = !!check?.done.includes(id);
            return (
              <TouchableOpacity
                key={id}
                onPress={() => toggleRoutineCheck(current.id, id)}
                disabled={!!check?.completed}
                activeOpacity={0.7}
                style={[styles.checkRow, { borderColor: theme.borderSoft }]}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: done }}
                accessibilityLabel={`${nameOf.get(id) || id}, ${prescriptionOf(current.targets[id] || { sets: 3, reps: 10 })}`}
              >
                <View style={[styles.box, { borderColor: done ? theme.success : theme.subtle, backgroundColor: done ? theme.success : 'transparent' }]}>
                  {done ? <Text style={styles.tick}>✓</Text> : null}
                </View>
                <Text style={[styles.exName, { color: theme.text, textDecorationLine: done ? 'line-through' : 'none' }]} numberOfLines={1}>
                  {nameOf.get(id) || id}
                </Text>
                <Text style={[styles.exTarget, { color: theme.muted }]}>{prescriptionOf(current.targets[id] || { sets: 3, reps: 10 })}</Text>
              </TouchableOpacity>
            );
          })}

          {check?.completed ? (
            <View style={[styles.doneBanner, { backgroundColor: theme.successSoft, borderColor: theme.success }]}>
              <Text style={[styles.doneText, { color: theme.success }]}>✓ Done for today</Text>
              <TouchableOpacity onPress={() => undoRoutineDone(current.id)} accessibilityLabel="Undo done for today">
                <Text style={[styles.undo, { color: theme.muted }]}>Undo</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.actions}>
              <TouchableOpacity onPress={() => start(current)} style={[styles.primaryBtn, { backgroundColor: theme.primary }]} accessibilityLabel={`Start ${current.name}`}>
                <Text style={styles.primaryText}>▶ Start workout</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => markDone(current)} style={[styles.secondaryBtn, { borderColor: theme.success }]} accessibilityLabel="Mark today done">
                <Text style={[styles.secondaryText, { color: theme.success }]}>
                  ✓ {check?.done.length ? `Done (${check.done.length}/${current.exerciseIds.length})` : 'Mark today done'}
                </Text>
              </TouchableOpacity>
            </View>
          )}
          <TouchableOpacity onPress={() => openBuilder(current)} accessibilityLabel={`Edit ${current.name}`}>
            <Text style={[styles.editLink, { color: theme.primary }]}>Edit routine ›</Text>
          </TouchableOpacity>
        </>
      ) : routines.length ? (
        <Text style={[styles.meta, { color: theme.muted }]}>No routine planned for today. Pick one below to do it now.</Text>
      ) : (
        <Text style={[styles.meta, { color: theme.muted }]}>
          Build your own workout: pick exercises one by one, choose your days, and tick them off each time.
        </Text>
      )}

      {others.length ? (
        <View style={[styles.others, { borderTopColor: theme.borderSoft }]}>
          {others.map(r => (
            <View key={r.id} style={styles.otherRow}>
              <TouchableOpacity style={{ flex: 1, minWidth: 0 }} onPress={() => setPickedId(r.id)} accessibilityLabel={`Show ${r.name}`}>
                <Text style={[styles.otherName, { color: theme.text }]} numberOfLines={1}>{r.name}</Text>
                <Text style={[styles.otherMeta, { color: theme.muted }]} numberOfLines={1}>
                  {r.exerciseIds.length} exercises · {daysLabel(r.days)}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => start(r)} style={[styles.smallBtn, { backgroundColor: theme.primarySoft }]} accessibilityLabel={`Start ${r.name}`}>
                <Text style={[styles.smallText, { color: theme.primary }]}>▶ Start</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => openBuilder(r)} style={[styles.smallBtn, { backgroundColor: theme.surfaceAlt }]} accessibilityLabel={`Edit ${r.name}`}>
                <Text style={[styles.smallText, { color: theme.text }]}>Edit</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      ) : null}

      {templates.map(t => (
        <View key={t.name} style={[styles.template, { borderColor: theme.primary, backgroundColor: theme.primarySoft }]}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[styles.otherName, { color: theme.text }]}>{t.name}</Text>
            <Text style={[styles.otherMeta, { color: theme.muted }]} numberOfLines={2}>
              {t.exerciseIds.length} exercises · ~{estimateMinutes(t.exerciseIds, t.targets, exercises)} min · {daysLabel(t.days)} · balanced push, pull, shoulders, arms
            </Text>
          </View>
          <TouchableOpacity onPress={() => addTemplate(t)} style={[styles.smallBtn, { backgroundColor: theme.primary }]} accessibilityLabel={`Add ${t.name}`}>
            <Text style={[styles.smallText, { color: '#ffffff' }]}>+ Add</Text>
          </TouchableOpacity>
        </View>
      ))}

      {builder.key > 0 ? (
        <RoutineBuilderModal key={builder.key} visible={builder.open} routine={builder.routine} onClose={() => setBuilder(b => ({ ...b, open: false }))} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 22, padding: 16, marginBottom: 14, gap: 8 },
  headRow: { flexDirection: 'row', alignItems: 'center' },
  eyebrow: { flex: 1, fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  newBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  newText: { fontSize: 12.5, fontWeight: '800' },
  title: { fontSize: 19, fontWeight: '800' },
  meta: { fontSize: 12.5, lineHeight: 18 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  tick: { color: '#ffffff', fontSize: 13, fontWeight: '900' },
  exName: { flex: 1, fontSize: 14, fontWeight: '600' },
  exTarget: { fontSize: 12.5, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 8, marginTop: 6 },
  primaryBtn: { flex: 1, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  primaryText: { color: '#ffffff', fontSize: 14, fontWeight: '800' },
  secondaryBtn: { flex: 1, borderRadius: 12, borderWidth: 1.5, paddingVertical: 11, alignItems: 'center' },
  secondaryText: { fontSize: 14, fontWeight: '800' },
  doneBanner: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, marginTop: 6 },
  doneText: { flex: 1, fontSize: 14, fontWeight: '800' },
  undo: { fontSize: 13, fontWeight: '700' },
  editLink: { fontSize: 13, fontWeight: '700', marginTop: 4 },
  others: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8, gap: 10 },
  otherRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  otherName: { fontSize: 14, fontWeight: '700' },
  otherMeta: { fontSize: 12, marginTop: 2 },
  smallBtn: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10 },
  smallText: { fontSize: 12.5, fontWeight: '800' },
  template: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 14, padding: 12, borderStyle: 'dashed' },
});
