import React, { useMemo, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { TouchableOpacity } from './Touchable';
import { KeyboardAvoidingView } from './KeyboardAvoidingView';
import { useSheetBottomPadding } from './useSheetBottomPadding';
import { useAppTheme } from '../theme/appTheme';
import { useFitnessApp } from '../navigation/FitnessAppContext';
import type { Exercise, MuscleGroup, Routine } from '../types/fitness';
import { balanceHints, coverage, DAY_LETTERS, defaultTarget, estimateMinutes, orderExercises } from '../utils/routines';

const TABS: { id: MuscleGroup; label: string }[] = [
  { id: 'chest', label: 'Chest' },
  { id: 'back', label: 'Back' },
  { id: 'shoulders', label: 'Shoulders' },
  { id: 'arms', label: 'Arms' },
  { id: 'legs', label: 'Legs' },
  { id: 'abs', label: 'Core' },
  { id: 'fullbody', label: 'Full body' },
];
const GROUP_LABEL = Object.fromEntries(TABS.map(t => [t.id, t.label])) as Record<MuscleGroup, string>;
/** Monday first, as people plan their week. */
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

/**
 * Builds or edits a routine: pick exercises one by one (by muscle group or search), and the app
 * keeps them in training order, suggests sets × reps, and points out anything unbalanced.
 */
export function RoutineBuilderModal({
  visible,
  routine,
  onClose,
}: {
  visible: boolean;
  /** The routine to edit; a new one when absent. */
  routine?: Routine | null;
  onClose: () => void;
}) {
  const theme = useAppTheme();
  const sheetBottomPadding = useSheetBottomPadding();
  const { exercises, saveRoutine, deleteRoutine } = useFitnessApp();
  // The form starts from the routine being edited (the card mounts a fresh builder each time it opens).
  const [name, setName] = useState(routine?.name || '');
  const [days, setDays] = useState<number[]>(routine?.days || []);
  const [ids, setIds] = useState<string[]>(routine?.exerciseIds || []);
  const [targets, setTargets] = useState<Routine['targets']>(routine?.targets || {});
  const [tab, setTab] = useState<MuscleGroup>('chest');
  const [search, setSearch] = useState('');

  const byId = useMemo(() => new Map(exercises.map(e => [e.id, e])), [exercises]);
  const ordered = useMemo(() => orderExercises(ids, exercises), [ids, exercises]);
  const hints = useMemo(() => balanceHints(ordered, targets, exercises), [ordered, targets, exercises]);
  const covered = useMemo(() => coverage(ordered, exercises), [ordered, exercises]);
  const minutes = useMemo(() => estimateMinutes(ordered, targets, exercises), [ordered, targets, exercises]);
  const choices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return exercises.filter(e =>
      q ? `${e.name} ${e.primaryMuscles.join(' ')} ${e.equipment}`.toLowerCase().includes(q) : e.muscleGroup === tab,
    );
  }, [exercises, tab, search]);

  const targetOf = (id: string) => targets[id] || defaultTarget(byId.get(id));
  const toggle = (id: string) => {
    if (ids.includes(id)) {
      setIds(ids.filter(x => x !== id));
    } else {
      setIds([...ids, id]);
      if (!targets[id]) setTargets({ ...targets, [id]: defaultTarget(byId.get(id)) });
    }
  };
  const bump = (id: string, key: 'sets' | 'reps', delta: number) => {
    const t = targetOf(id);
    const value = key === 'sets' ? Math.min(8, Math.max(1, t.sets + delta)) : Math.min(60, Math.max(1, t.reps + delta));
    setTargets({ ...targets, [id]: { ...t, [key]: value } });
  };
  const toggleDay = (d: number) => setDays(days.includes(d) ? days.filter(x => x !== d) : [...days, d]);

  const save = () => {
    if (!ordered.length) {
      Alert.alert('Add exercises', 'Pick at least one exercise for this routine.');
      return;
    }
    saveRoutine({ id: routine?.id, name: name.trim() || 'My routine', exerciseIds: ordered, targets, days });
    onClose();
  };
  const remove = () => {
    if (!routine) return;
    Alert.alert('Delete routine?', `"${routine.name}" will be removed. Workouts you already did stay in your history.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteRoutine(routine.id);
          onClose();
        },
      },
    ]);
  };

  const hintColor = (level: string) => (level === 'warn' ? theme.warning : level === 'good' ? theme.success : theme.primary);

  return (
    <Modal visible={visible} transparent statusBarTranslucent navigationBarTranslucent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.root}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border, paddingBottom: sheetBottomPadding }]}>
          <View style={styles.head}>
            <Text style={[styles.title, { color: theme.text }]}>{routine ? 'Edit routine' : 'New routine'}</Text>
            <TouchableOpacity onPress={onClose} style={[styles.close, { backgroundColor: theme.surfaceAlt }]} accessibilityLabel="Close">
              <Text style={{ color: theme.text, fontSize: 16, fontWeight: '800' }}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Routine name, e.g. Upper body"
              placeholderTextColor={theme.subtle}
              style={[styles.nameInput, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
              accessibilityLabel="Routine name"
            />

            <Text style={[styles.label, { color: theme.muted }]}>DAYS</Text>
            <View style={styles.dayRow}>
              {WEEK_ORDER.map(d => {
                const on = days.includes(d);
                return (
                  <TouchableOpacity
                    key={d}
                    onPress={() => toggleDay(d)}
                    style={[styles.day, { backgroundColor: on ? theme.primary : theme.surfaceAlt, borderColor: on ? theme.primary : theme.border }]}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={DAY_LETTERS[d]}
                  >
                    <Text style={[styles.dayText, { color: on ? '#ffffff' : theme.text }]}>{DAY_LETTERS[d].slice(0, 2)}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.label, { color: theme.muted }]}>
              YOUR EXERCISES · {ordered.length}
              {ordered.length ? ` · ~${minutes} min` : ''}
            </Text>
            {ordered.length === 0 ? (
              <Text style={[styles.empty, { color: theme.subtle }]}>Pick exercises below. They go in the best order by themselves.</Text>
            ) : (
              ordered.map((id, i) => {
                const e = byId.get(id);
                const t = targetOf(id);
                return (
                  <View key={id} style={[styles.pickedRow, { borderColor: theme.borderSoft, backgroundColor: theme.surfaceAlt }]}>
                    <Text style={[styles.pickedIndex, { color: theme.primary }]}>{i + 1}</Text>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[styles.pickedName, { color: theme.text }]} numberOfLines={1}>{e?.name || id}</Text>
                      <View style={styles.stepRow}>
                        <Stepper label="sets" value={t.sets} onMinus={() => bump(id, 'sets', -1)} onPlus={() => bump(id, 'sets', 1)} />
                        <Text style={{ color: theme.subtle, fontWeight: '700' }}>×</Text>
                        <Stepper label="reps" value={t.reps} onMinus={() => bump(id, 'reps', -1)} onPlus={() => bump(id, 'reps', 1)} />
                      </View>
                    </View>
                    <TouchableOpacity onPress={() => toggle(id)} hitSlop={8} accessibilityLabel={`Remove ${e?.name || id}`} style={styles.removeBtn}>
                      <Text style={{ color: theme.danger, fontSize: 16, fontWeight: '800' }}>✕</Text>
                    </TouchableOpacity>
                  </View>
                );
              })
            )}

            {hints.length ? (
              <View style={[styles.hintBox, { backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft }]}>
                {hints.map(h => (
                  <View key={h.text} style={styles.hintRow}>
                    <View style={[styles.hintDot, { backgroundColor: hintColor(h.level) }]} />
                    <Text style={[styles.hintText, { color: theme.text }]}>{h.text}</Text>
                    {h.addId && !ids.includes(h.addId) && byId.has(h.addId) ? (
                      <TouchableOpacity onPress={() => toggle(h.addId!)} style={[styles.hintAdd, { backgroundColor: theme.primarySoft }]} accessibilityLabel={`Add ${byId.get(h.addId)?.name}`}>
                        <Text style={[styles.hintAddText, { color: theme.primary }]}>+ Add</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                ))}
                {covered.length ? (
                  <Text style={[styles.coverText, { color: theme.muted }]}>
                    Trains: {covered.map(c => `${GROUP_LABEL[c.group] || c.group} ${c.count}`).join(' · ')}
                  </Text>
                ) : null}
              </View>
            ) : null}

            <Text style={[styles.label, { color: theme.muted }]}>ADD EXERCISES</Text>
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search all exercises…"
              placeholderTextColor={theme.subtle}
              style={[styles.search, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
              accessibilityLabel="Search exercises"
            />
            {!search.trim() ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs} keyboardShouldPersistTaps="handled">
                {TABS.map(t => {
                  const on = tab === t.id;
                  const picked = ids.filter(id => byId.get(id)?.muscleGroup === t.id).length;
                  return (
                    <TouchableOpacity
                      key={t.id}
                      onPress={() => setTab(t.id)}
                      style={[styles.tab, { backgroundColor: on ? theme.primary : theme.surfaceAlt, borderColor: on ? theme.primary : theme.border }]}
                    >
                      <Text style={[styles.tabText, { color: on ? '#ffffff' : theme.text }]}>
                        {t.label}
                        {picked ? ` · ${picked}` : ''}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            ) : null}
            {choices.map(e => (
              <ChoiceRow key={e.id} exercise={e} picked={ids.includes(e.id)} onToggle={toggle} />
            ))}
            {choices.length === 0 ? <Text style={[styles.empty, { color: theme.subtle }]}>No exercise matches that.</Text> : null}
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: theme.borderSoft }]}>
            {routine ? (
              <TouchableOpacity onPress={remove} style={[styles.deleteBtn, { borderColor: theme.danger }]} accessibilityLabel="Delete routine">
                <Text style={[styles.deleteText, { color: theme.danger }]}>Delete</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              onPress={save}
              style={[styles.saveBtn, { backgroundColor: theme.primary, opacity: ordered.length ? 1 : 0.5 }]}
              accessibilityLabel="Save routine"
            >
              <Text style={styles.saveText}>{routine ? 'Save changes' : `Save routine${ordered.length ? ` · ${ordered.length}` : ''}`}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Stepper({ label, value, onMinus, onPlus }: { label: string; value: number; onMinus: () => void; onPlus: () => void }) {
  const theme = useAppTheme();
  return (
    <View style={[styles.stepper, { borderColor: theme.border, backgroundColor: theme.surface }]}>
      <TouchableOpacity onPress={onMinus} hitSlop={6} style={styles.stepBtn} accessibilityLabel={`Fewer ${label}`}>
        <Text style={[styles.stepSign, { color: theme.text }]}>−</Text>
      </TouchableOpacity>
      <Text style={[styles.stepValue, { color: theme.text }]} accessibilityLabel={`${value} ${label}`}>
        {value} <Text style={{ color: theme.subtle, fontSize: 11 }}>{label}</Text>
      </Text>
      <TouchableOpacity onPress={onPlus} hitSlop={6} style={styles.stepBtn} accessibilityLabel={`More ${label}`}>
        <Text style={[styles.stepSign, { color: theme.text }]}>+</Text>
      </TouchableOpacity>
    </View>
  );
}

const ChoiceRow = React.memo(function ChoiceRow({ exercise, picked, onToggle }: { exercise: Exercise; picked: boolean; onToggle: (id: string) => void }) {
  const theme = useAppTheme();
  return (
    <TouchableOpacity
      onPress={() => onToggle(exercise.id)}
      activeOpacity={0.7}
      style={[styles.choice, { borderColor: picked ? theme.primary : theme.borderSoft, backgroundColor: picked ? theme.primarySoft : theme.surface }]}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: picked }}
      accessibilityLabel={exercise.name}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[styles.choiceName, { color: theme.text }]} numberOfLines={1}>{exercise.name}</Text>
        <Text style={[styles.choiceMeta, { color: theme.muted }]} numberOfLines={1}>
          {exercise.equipment} · {exercise.mechanics === 'compound' ? 'big lift' : 'isolation'} · {exercise.primaryMuscles[0] || ''}
        </Text>
      </View>
      <View style={[styles.choiceMark, { backgroundColor: picked ? theme.primary : 'transparent', borderColor: picked ? theme.primary : theme.subtle }]}>
        <Text style={{ color: picked ? '#ffffff' : theme.subtle, fontWeight: '900' }}>{picked ? '✓' : '+'}</Text>
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { maxHeight: '92%', borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1 },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: 16, paddingBottom: 8 },
  title: { flex: 1, fontSize: 20, fontWeight: '800' },
  close: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: 16, paddingBottom: 20, gap: 8 },
  nameInput: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 15, fontWeight: '600' },
  label: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8, marginTop: 10 },
  dayRow: { flexDirection: 'row', gap: 6 },
  day: { flex: 1, borderWidth: 1, borderRadius: 10, paddingVertical: 9, alignItems: 'center' },
  dayText: { fontSize: 12, fontWeight: '800' },
  empty: { fontSize: 13, paddingVertical: 6 },
  pickedRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 12, padding: 10 },
  pickedIndex: { width: 20, fontSize: 15, fontWeight: '900', textAlign: 'center' },
  pickedName: { fontSize: 14, fontWeight: '700' },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 9 },
  stepBtn: { paddingHorizontal: 10, paddingVertical: 4 },
  stepSign: { fontSize: 16, fontWeight: '800' },
  stepValue: { fontSize: 13, fontWeight: '800', minWidth: 44, textAlign: 'center' },
  removeBtn: { padding: 6 },
  hintBox: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 8, marginTop: 4 },
  hintRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  hintDot: { width: 8, height: 8, borderRadius: 4 },
  hintText: { flex: 1, fontSize: 12.5, lineHeight: 17 },
  hintAdd: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  hintAddText: { fontSize: 12, fontWeight: '800' },
  coverText: { fontSize: 11.5, fontWeight: '600' },
  search: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14 },
  tabs: { gap: 6, paddingVertical: 2 },
  tab: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  tabText: { fontSize: 12.5, fontWeight: '700' },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 },
  choiceName: { fontSize: 14, fontWeight: '700' },
  choiceMeta: { fontSize: 11.5, marginTop: 2, textTransform: 'capitalize' },
  choiceMark: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  footer: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 10, borderTopWidth: 1 },
  deleteBtn: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 16, justifyContent: 'center' },
  deleteText: { fontSize: 14, fontWeight: '800' },
  saveBtn: { flex: 1, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  saveText: { color: '#ffffff', fontSize: 15, fontWeight: '800' },
});
