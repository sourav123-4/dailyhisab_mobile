import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { TouchableOpacity } from './Touchable';
import { Equipment } from '../types/fitness';
import { useAppTheme } from '../theme/appTheme';
import { useFitnessApp } from '../navigation/FitnessAppContext';
import { KeyboardAvoidingView } from './KeyboardAvoidingView';
import { useSheetBottomPadding } from './useSheetBottomPadding';

/** Common dumbbell sizes for the "my dumbbells" editor. */
export const COMMON_DUMBBELL_KG = [1, 2, 2.5, 3, 4, 5, 6, 7.5, 8, 10, 12.5, 15, 17.5, 20, 22.5, 25, 27.5, 30, 32.5, 35, 40];

/** Reads "2.5", "2,5" or "2.5 kg" as 2.5; empty or invalid is null. */
export const parseKg = (text: string): number | null => {
  const n = parseFloat(text.replace(',', '.').replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) && n >= 0 && n <= 500 ? Math.round(n * 100) / 100 : null;
};

export const formatKg = (kg: number) => (Number.isInteger(kg) ? String(kg) : String(Math.round(kg * 100) / 100));

const usesDumbbells = (equipment?: Equipment) => equipment === 'dumbbell' || equipment === 'kettlebell';

/**
 * Picks the weight for a set: the person's own dumbbells as one-tap chips, − / + steps, or an
 * exact number (decimals like 2.5 work). Can apply the weight to the remaining sets too, and
 * lets the person edit which dumbbells they own.
 */
export function WeightPickerModal({
  visible,
  exerciseName,
  equipment,
  setNumber,
  initialKg,
  onClose,
  onApply,
}: {
  visible: boolean;
  exerciseName: string;
  equipment?: Equipment;
  setNumber: number;
  initialKg: number;
  onClose: () => void;
  /** `toRemaining`: also use this weight for later sets that aren't ticked yet. */
  onApply: (kg: number, toRemaining: boolean) => void;
}) {
  const theme = useAppTheme();
  const { profile, updateProfile } = useFitnessApp();
  const bottomPad = useSheetBottomPadding(16);
  const dumbbell = usesDumbbells(equipment);
  const owned = useMemo(() => [...(profile.dumbbellWeightsKg || [])].sort((a, b) => a - b), [profile.dumbbellWeightsKg]);

  const [kg, setKg] = useState(initialKg);
  const [text, setText] = useState(formatKg(initialKg));
  const [toRemaining, setToRemaining] = useState(true);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<number[]>(owned);
  const [customText, setCustomText] = useState('');

  useEffect(() => {
    if (!visible) return;
    setKg(initialKg);
    setText(formatKg(initialKg));
    setToRemaining(true);
    setEditing(false);
    setDraft(owned);
    setCustomText('');
    // Reset only when the sheet opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const choose = (value: number) => {
    const v = Math.max(0, Math.round(value * 100) / 100);
    setKg(v);
    setText(formatKg(v));
  };

  // Dumbbells step through the sizes the person owns; other kit moves in standard plate steps.
  const step = (dir: 1 | -1) => {
    if (dumbbell && owned.length >= 2) {
      const next = dir === 1 ? owned.find(w => w > kg + 1e-9) : [...owned].reverse().find(w => w < kg - 1e-9);
      if (next !== undefined) return choose(next);
    }
    const inc = equipment === 'barbell' || equipment === 'machine' || equipment === 'cable' ? 2.5 : kg < 10 ? 0.5 : 1;
    choose(kg + dir * inc);
  };

  const saveOwned = async () => {
    const extra = parseKg(customText);
    const list = [...new Set([...draft, ...(extra && extra > 0 ? [extra] : [])])].sort((a, b) => a - b);
    await updateProfile({ dumbbellWeightsKg: list });
    setEditing(false);
    setCustomText('');
    if (list.length && !list.includes(kg)) choose(list[Math.floor((list.length - 1) / 2)]);
  };

  const chips = dumbbell ? owned : [];

  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { backgroundColor: theme.surface, paddingBottom: bottomPad }]}>
          <View style={[styles.grabber, { backgroundColor: theme.border }]} />
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {!editing ? (
              <>
                <Text style={[styles.eyebrow, { color: theme.primary }]}>SET {setNumber} · WEIGHT</Text>
                <Text style={[styles.title, { color: theme.text }]} numberOfLines={2}>{exerciseName}</Text>
                {dumbbell ? (
                  <Text style={[styles.note, { color: theme.muted }]}>
                    Enter the weight of one dumbbell. Using two 2.5 kg dumbbells? Choose 2.5.
                  </Text>
                ) : equipment === 'bodyweight' ? (
                  <Text style={[styles.note, { color: theme.muted }]}>Extra weight you add (backpack, plate). 0 = bodyweight only.</Text>
                ) : null}

                {/* − value + */}
                <View style={styles.stepper}>
                  <TouchableOpacity onPress={() => step(-1)} style={[styles.stepBtn, { backgroundColor: theme.surfaceAlt }]} accessibilityLabel="Less weight">
                    <Text style={[styles.stepText, { color: theme.text }]}>−</Text>
                  </TouchableOpacity>
                  <View style={styles.valueBox}>
                    <TextInput
                      value={text}
                      onChangeText={t => {
                        setText(t);
                        const v = parseKg(t);
                        if (v !== null) setKg(v);
                      }}
                      onBlur={() => setText(formatKg(kg))}
                      keyboardType="decimal-pad"
                      selectTextOnFocus
                      style={[styles.valueInput, { color: theme.text, borderColor: theme.border }]}
                      accessibilityLabel="Weight in kilograms"
                    />
                    <Text style={[styles.unit, { color: theme.subtle }]}>{dumbbell ? 'kg each' : 'kg'}</Text>
                  </View>
                  <TouchableOpacity onPress={() => step(1)} style={[styles.stepBtn, { backgroundColor: theme.surfaceAlt }]} accessibilityLabel="More weight">
                    <Text style={[styles.stepText, { color: theme.text }]}>+</Text>
                  </TouchableOpacity>
                </View>

                {dumbbell ? (
                  <View style={styles.section}>
                    <View style={styles.sectionHead}>
                      <Text style={[styles.sectionTitle, { color: theme.text }]}>My dumbbells</Text>
                      <TouchableOpacity onPress={() => setEditing(true)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                        <Text style={[styles.link, { color: theme.primary }]}>{owned.length ? 'Edit' : 'Add'}</Text>
                      </TouchableOpacity>
                    </View>
                    {chips.length ? (
                      <View style={styles.chips}>
                        {chips.map(w => {
                          const on = Math.abs(w - kg) < 1e-9;
                          return (
                            <TouchableOpacity
                              key={w}
                              onPress={() => choose(w)}
                              style={[styles.chip, { backgroundColor: on ? theme.primary : theme.surfaceAlt, borderColor: on ? theme.primary : theme.borderSoft }]}
                            >
                              <Text style={[styles.chipText, { color: on ? '#ffffff' : theme.text }]}>{formatKg(w)} kg</Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    ) : (
                      <TouchableOpacity onPress={() => setEditing(true)} style={[styles.emptyOwned, { borderColor: theme.border }]}>
                        <Text style={[styles.emptyOwnedText, { color: theme.muted }]}>
                          Tell us which dumbbells you have (e.g. 2.5 kg) and they'll be one tap away, and used to start new exercises.
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                ) : null}

                <TouchableOpacity onPress={() => setToRemaining(v => !v)} style={styles.toggleRow} activeOpacity={0.8}>
                  <View style={[styles.checkbox, { borderColor: toRemaining ? theme.primary : theme.border, backgroundColor: toRemaining ? theme.primary : 'transparent' }]}>
                    {toRemaining ? <Text style={styles.checkMark}>✓</Text> : null}
                  </View>
                  <Text style={[styles.toggleText, { color: theme.text }]}>Use for the remaining sets too</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => onApply(kg, toRemaining)}
                  style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
                  activeOpacity={0.85}
                >
                  <Text style={styles.primaryText}>Set {formatKg(kg)} kg{dumbbell ? ' each' : ''}</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <Text style={[styles.eyebrow, { color: theme.primary }]}>MY DUMBBELLS</Text>
                <Text style={[styles.title, { color: theme.text }]}>Which sizes do you have?</Text>
                <Text style={[styles.note, { color: theme.muted }]}>Tick each size once — a pair of 2.5 kg dumbbells is just 2.5.</Text>
                <View style={[styles.chips, { marginTop: 12 }]}>
                  {[...new Set([...COMMON_DUMBBELL_KG, ...draft])].sort((a, b) => a - b).map(w => {
                    const on = draft.includes(w);
                    return (
                      <TouchableOpacity
                        key={w}
                        onPress={() => setDraft(prev => (on ? prev.filter(x => x !== w) : [...prev, w]))}
                        style={[styles.chip, { backgroundColor: on ? theme.primary : theme.surfaceAlt, borderColor: on ? theme.primary : theme.borderSoft }]}
                      >
                        <Text style={[styles.chipText, { color: on ? '#ffffff' : theme.text }]}>{formatKg(w)} kg</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <View style={styles.customRow}>
                  <TextInput
                    value={customText}
                    onChangeText={setCustomText}
                    placeholder="Other size, e.g. 3.75"
                    placeholderTextColor={theme.subtle}
                    keyboardType="decimal-pad"
                    style={[styles.customInput, { color: theme.text, backgroundColor: theme.surfaceAlt }]}
                  />
                  <Text style={[styles.unit, { color: theme.subtle }]}>kg</Text>
                </View>
                <View style={styles.editActions}>
                  <TouchableOpacity onPress={() => setEditing(false)} style={[styles.secondaryBtn, { backgroundColor: theme.surfaceAlt }]}>
                    <Text style={[styles.secondaryText, { color: theme.text }]}>Back</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={saveOwned} style={[styles.primaryBtn, styles.flex, { backgroundColor: theme.primary, marginTop: 0 }]}>
                    <Text style={styles.primaryText}>Save my dumbbells</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(5,8,16,0.55)' },
  sheet: { borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 20, paddingTop: 8, maxHeight: '88%' },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: 12 },
  eyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  title: { fontSize: 20, fontWeight: '800', marginTop: 2 },
  note: { fontSize: 13, lineHeight: 18, marginTop: 6 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18 },
  stepBtn: { width: 58, height: 58, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 30, fontWeight: '700', marginTop: -2 },
  valueBox: { alignItems: 'center', flex: 1 },
  valueInput: { fontSize: 40, fontWeight: '800', textAlign: 'center', minWidth: 140, borderBottomWidth: 2, paddingVertical: 2 },
  unit: { fontSize: 13, fontWeight: '700', marginTop: 4 },
  section: { marginTop: 20 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  sectionTitle: { fontSize: 14.5, fontWeight: '800' },
  link: { fontSize: 13.5, fontWeight: '800' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  chipText: { fontSize: 14, fontWeight: '800' },
  emptyOwned: { borderWidth: 1.5, borderStyle: 'dashed', borderRadius: 14, padding: 12 },
  emptyOwnedText: { fontSize: 13, lineHeight: 18 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18 },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  checkMark: { color: '#ffffff', fontSize: 13, fontWeight: '900' },
  toggleText: { fontSize: 14, fontWeight: '600' },
  primaryBtn: { borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 16 },
  primaryText: { color: '#ffffff', fontSize: 15.5, fontWeight: '800' },
  customRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 },
  customInput: { flex: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11, fontSize: 15 },
  editActions: { flexDirection: 'row', gap: 10, marginTop: 18 },
  secondaryBtn: { borderRadius: 14, paddingVertical: 15, paddingHorizontal: 20, alignItems: 'center' },
  secondaryText: { fontSize: 15, fontWeight: '800' },
  flex: { flex: 1 },
});
