import React, { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { TouchableOpacity } from '../components/Touchable';
import { useFitnessApp } from '../navigation/FitnessAppContext';
import { useAppTheme } from '../theme/appTheme';
import { RestTimerModal } from '../components/RestTimerModal';
import { ExerciseThumb } from '../components/ExerciseThumb';
import { WeightPickerModal, formatKg } from '../components/WeightPickerModal';
import { lightLoadReps } from '../utils/workoutPlanner';
import { ExerciseDetailModal } from './ExerciseDetailModal';
import { Exercise } from '../types/fitness';
import { EXERCISES_DATABASE, MUSCLE_GROUPS_META } from '../data/exercisesData';
import { localDateISO, nextStreakDays } from '../utils/date';

export const ActiveWorkoutScreen = ({ navigation }: any) => {
  const theme = useAppTheme();
  const {
    activeWorkout,
    logSetToActiveWorkout,
    deleteSetFromActiveWorkout,
    finishActiveWorkout,
    cancelActiveWorkout,
    profile,
    weeklySplit,
  } = useFitnessApp();

  // Targets from the weekly plan for this session (matched by its title).
  const planTargets = activeWorkout ? weeklySplit.find(d => d.splitTitle === activeWorkout.title)?.prescriptions : undefined;

  const [restTimerVisible, setRestTimerVisible] = useState(false);
  const [howToExercise, setHowToExercise] = useState<Exercise | null>(null);
  const [weightPick, setWeightPick] = useState<{
    exerciseId: string;
    setId: string;
    setNumber: number;
    kg: number;
    name: string;
    equipment?: Exercise['equipment'];
  } | null>(null);
  const [restSeconds, setRestSeconds] = useState(profile.restTimerSeconds || 90);
  const [now, setNow] = useState(Date.now());

  // Live workout clock.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const startRest = (seconds: number) => {
    setRestSeconds(seconds);
    setRestTimerVisible(true);
  };

  if (!activeWorkout) {
    return (
      <View style={[styles.emptyContainer, { backgroundColor: theme.bg }]}>
        <Text style={[styles.emptyEmoji]}>🏋️</Text>
        <Text style={[styles.emptyTitle, { color: theme.text }]}>No Active Workout</Text>
        <Text style={[styles.emptySub, { color: theme.muted }]}>
          Head over to the Today tab or Muscle Explorer to start a training session!
        </Text>
        <TouchableOpacity
          style={[styles.backHomeBtn, { backgroundColor: theme.primary }]}
          onPress={() => navigation.navigate('MainTabs', { screen: 'Today' })}
        >
          <Text style={styles.backHomeBtnText}>GO TO TODAY'S ROUTINE</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const startedAt = parseInt(activeWorkout.id.split('_')[1] || '0', 10) || now;
  const elapsed = Math.max(0, Math.floor((now - startedAt) / 1000));
  const clock = `${Math.floor(elapsed / 3600) ? `${Math.floor(elapsed / 3600)}:` : ''}${String(Math.floor((elapsed % 3600) / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`;
  const doneSets = activeWorkout.exercises.reduce((n, e) => n + e.sets.filter(set => set.isCompleted).length, 0);
  const totalSets = activeWorkout.exercises.reduce((n, e) => n + e.sets.length, 0);

  const handleFinish = async () => {
    if (doneSets === 0) {
      Alert.alert('Nothing to save yet', 'Tick the circle next to each set you finish, then save the workout.');
      return;
    }
    // Same rule the context applies: a second workout today keeps the streak, it doesn't add a day.
    const streakAfter = nextStreakDays(profile.lastWorkoutDate, profile.streakDays, localDateISO());
    const finished = await finishActiveWorkout();
    if (finished) {
      Alert.alert(
        'Workout saved 💪',
        `Time: ${finished.durationMinutes} min\nSets done: ${doneSets}\nVolume lifted: ${finished.totalVolumeKg} ${profile.unit}\nEstimated burn: ${finished.caloriesBurned} kcal\nStreak: ${streakAfter} day${streakAfter === 1 ? '' : 's'}`,
        [{ text: 'Done', onPress: () => navigation.navigate('MainTabs', { screen: 'Today' }) }]
      );
    }
  };

  const confirmDeleteSet = (exerciseId: string, setId: string, setNumber: number, exerciseName: string) => {
    Alert.alert(`Remove set ${setNumber}?`, `This removes set ${setNumber} from ${exerciseName}.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => deleteSetFromActiveWorkout(exerciseId, setId) },
    ]);
  };

  const handleCancel = () => {
    Alert.alert('Discard Workout?', 'Are you sure you want to cancel and discard this active session?', [
      { text: 'Keep Training', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => {
        cancelActiveWorkout();
        navigation.navigate('MainTabs', { screen: 'Today' });
      }},
    ]);
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      {/* Top Header Bar */}
      <View style={[styles.header, { borderBottomColor: theme.borderSoft }]}>
        <TouchableOpacity onPress={() => navigation.navigate('MainTabs', { screen: 'Today' })} style={styles.backBtn}>
          <Text style={[styles.backBtnText, { color: theme.text }]}>✕ Minimize</Text>
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <View style={[styles.liveDot, { backgroundColor: theme.primary }]} />
          <Text style={[styles.headerTitle, { color: theme.text }]}>WORKOUT IN PROGRESS</Text>
        </View>

        <TouchableOpacity onPress={() => setRestTimerVisible(true)} style={[styles.restHeaderBtn, { backgroundColor: theme.surfaceAlt }]}>
          <Text style={[styles.restHeaderBtnText, { color: theme.accent }]}>⏱ Rest</Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Workout Session Info Banner */}
        <View style={[styles.infoBanner, { backgroundColor: theme.surface, borderColor: theme.borderSoft }]}>
          <View>
            <Text style={[styles.sessionTitle, { color: theme.text }]}>{activeWorkout.title}</Text>
            <Text style={[styles.sessionTime, { color: theme.muted }]}>
              ⏱ {clock} • {doneSets}/{totalSets} sets done
            </Text>
          </View>

          <View style={styles.volumeBadge}>
            <Text style={[styles.volumeNumber, { color: theme.primary }]}>
              {activeWorkout.totalVolumeKg}
            </Text>
            <Text style={[styles.volumeLabel, { color: theme.subtle }]}>VOL ({profile.unit.toUpperCase()})</Text>
          </View>
        </View>

        {/* Exercises Logger List */}
        {activeWorkout.exercises.map((exLog, exIdx) => {
          const meta = MUSCLE_GROUPS_META.find((m) => m.id === exLog.muscleGroup);
          const exInfo = EXERCISES_DATABASE.find((e) => e.id === exLog.exerciseId);
          const exRest = exInfo?.restSeconds || profile.restTimerSeconds || 90;

          return (
            <View
              key={exLog.exerciseId || exIdx}
              style={[styles.exerciseCard, { backgroundColor: theme.surface, borderColor: theme.borderSoft }]}
            >
              {/* Exercise Header */}
              <View style={styles.exCardHeader}>
                {exInfo ? (
                  <TouchableOpacity activeOpacity={0.8} onPress={() => setHowToExercise(exInfo)} accessibilityLabel={`How to do ${exLog.exerciseName}`}>
                    <ExerciseThumb exercise={exInfo} width={64} height={70} />
                  </TouchableOpacity>
                ) : null}
                <TouchableOpacity style={{ flex: 1 }} activeOpacity={exInfo ? 0.7 : 1} disabled={!exInfo} onPress={() => exInfo && setHowToExercise(exInfo)}>
                  <View style={[styles.muscleTag, { backgroundColor: `${meta?.color || theme.primary}22` }]}>
                    <Text style={[styles.muscleTagText, { color: meta?.color || theme.primary }]}>
                      {exLog.muscleGroup.toUpperCase()}
                    </Text>
                  </View>
                  <Text style={[styles.exName, { color: theme.text }]}>{exLog.exerciseName}</Text>
                  {planTargets?.[exLog.exerciseId] ? (
                    <Text style={[styles.targetText, { color: theme.primary }]}>Target: {planTargets[exLog.exerciseId]}</Text>
                  ) : null}
                  {exLog.suggestion ? (
                    <Text style={[styles.suggestionText, { color: theme.success }]}>📈 {exLog.suggestion}</Text>
                  ) : null}
                  {exInfo ? <Text style={[styles.howToLink, { color: theme.primary }]}>How to do it ›</Text> : null}
                  {(() => {
                    // Light dumbbells: say how many reps to do with the weight actually chosen.
                    const working = exLog.sets.find(st => !st.isCompleted) || exLog.sets[exLog.sets.length - 1];
                    const light = working ? lightLoadReps(exLog.exerciseId, working.weightKg) : null;
                    if (!light) return null;
                    return (
                      <View style={[styles.lightHint, { backgroundColor: theme.warningSoft }]}>
                        <Text style={[styles.lightHintTitle, { color: theme.text }]}>
                          {formatKg(working!.weightKg)} kg → do {light.reps} reps
                        </Text>
                        <Text style={[styles.lightHintText, { color: theme.muted }]}>{light.note}</Text>
                      </View>
                    );
                  })()}
                </TouchableOpacity>

                {/* Rest Timer Button */}
                <TouchableOpacity
                  activeOpacity={0.7}
                  style={[styles.timerPill, { backgroundColor: theme.surfaceAlt, borderColor: theme.accent }]}
                  onPress={() => startRest(exRest)}
                >
                  <Text style={[styles.timerPillText, { color: theme.accent }]}>⏱ {exRest}s</Text>
                </TouchableOpacity>
              </View>

              {/* Set Table Header */}
              <View style={styles.tableHeaderRow}>
                <Text style={[styles.tableColHeader, { flex: 0.8, color: theme.subtle }]}>SET</Text>
                <Text style={[styles.tableColHeader, { flex: 1.2, color: theme.subtle }]}>PREVIOUS</Text>
                <Text style={[styles.tableColHeader, { flex: 1.4, color: theme.subtle }]}>
                  {exInfo?.equipment === 'dumbbell' || exInfo?.equipment === 'kettlebell' ? 'KG EACH' : 'KG'}
                </Text>
                <Text style={[styles.tableColHeader, { flex: 1.2, color: theme.subtle }]}>REPS</Text>
                <Text style={[styles.tableColHeader, { flex: 0.9, textAlign: 'center', color: theme.subtle }]}>DONE</Text>
              </View>

              {/* Sets Rows */}
              {exLog.sets.map((set, setIdx) => {
                return (
                  <View
                    key={set.id || setIdx}
                    style={[
                      styles.setRow,
                      {
                        backgroundColor: set.isCompleted ? `${theme.success}15` : theme.surfaceAlt,
                        borderColor: set.isCompleted ? theme.success : theme.borderSoft,
                      },
                    ]}
                  >
                    <TouchableOpacity
                      style={{ flex: 0.8 }}
                      onPress={() => confirmDeleteSet(exLog.exerciseId, set.id, set.setNumber, exLog.exerciseName)}
                      onLongPress={() => confirmDeleteSet(exLog.exerciseId, set.id, set.setNumber, exLog.exerciseName)}
                      hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
                      accessibilityLabel={`Set ${set.setNumber}, tap to remove`}
                    >
                      <Text style={[styles.setNumCol, { color: theme.text }]}>#{set.setNumber}</Text>
                      <Text style={[styles.removeHint, { color: theme.subtle }]}>remove</Text>
                    </TouchableOpacity>

                    <Text style={[styles.prevCol, { flex: 1.2, color: theme.muted }]}>
                      {set.previousWeight ? `${formatKg(set.previousWeight)}kg × ${set.previousReps}` : '—'}
                    </Text>

                    {/* Weight Input */}
                    <View style={{ flex: 1.4, paddingRight: 6 }}>
                      <TouchableOpacity
                        activeOpacity={0.75}
                        onPress={() =>
                          setWeightPick({
                            exerciseId: exLog.exerciseId,
                            setId: set.id,
                            setNumber: set.setNumber,
                            kg: set.weightKg,
                            name: exLog.exerciseName,
                            equipment: exInfo?.equipment,
                          })
                        }
                        style={[styles.numInput, styles.weightBtn, { backgroundColor: theme.input, borderColor: theme.borderSoft }]}
                        accessibilityLabel={`Set ${set.setNumber} weight ${formatKg(set.weightKg)} kilograms, tap to change`}
                      >
                        <Text style={[styles.weightText, { color: theme.text }]}>{formatKg(set.weightKg)}</Text>
                        <Text style={[styles.weightCaret, { color: theme.subtle }]}>▾</Text>
                      </TouchableOpacity>
                    </View>

                    {/* Reps Input */}
                    <View style={{ flex: 1.2, paddingRight: 6 }}>
                      <TextInput
                        style={[styles.numInput, { color: theme.text, backgroundColor: theme.input, borderColor: theme.borderSoft }]}
                        keyboardType="numeric"
                        defaultValue={set.reps.toString()}
                        onEndEditing={(e) => {
                          const r = parseInt(e.nativeEvent.text, 10) || 0;
                          logSetToActiveWorkout(exLog.exerciseId, { id: set.id, reps: r });
                        }}
                      />
                    </View>

                    {/* Completion Checkmark */}
                    <TouchableOpacity
                      activeOpacity={0.7}
                      hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: !!set.isCompleted }}
                      accessibilityLabel={`Set ${set.setNumber} done`}
                      style={[
                        styles.checkBtn,
                        {
                          backgroundColor: set.isCompleted ? theme.success : theme.surface,
                          borderColor: set.isCompleted ? theme.success : theme.subtle,
                        },
                      ]}
                      onPress={() => {
                        const nextCompleted = !set.isCompleted;
                        logSetToActiveWorkout(exLog.exerciseId, {
                          id: set.id,
                          isCompleted: nextCompleted,
                        });
                        if (nextCompleted) {
                          startRest(exRest);
                        }
                      }}
                    >
                      <Text style={[styles.checkBtnText, { color: set.isCompleted ? '#fff' : theme.muted }]}>
                        {set.isCompleted ? '✓' : ''}
                      </Text>
                    </TouchableOpacity>
                  </View>
                );
              })}

              {/* Add Set Button */}
              <TouchableOpacity
                activeOpacity={0.7}
                style={[styles.addSetBtn, { backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft }]}
                onPress={() => logSetToActiveWorkout(exLog.exerciseId, {})}
              >
                <Text style={[styles.addSetBtnText, { color: theme.accent }]}>+ ADD SET</Text>
              </TouchableOpacity>
            </View>
          );
        })}

        {/* Add Another Exercise Button */}
        <TouchableOpacity
          activeOpacity={0.8}
          style={[styles.addMoreExBtn, { backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft }]}
          onPress={() => navigation.navigate('MainTabs', { screen: 'MuscleExplore' })}
        >
          <Text style={[styles.addMoreExBtnText, { color: theme.text }]}>+ ADD MORE EXERCISES</Text>
        </TouchableOpacity>

        {/* Action Buttons: Finish Workout & Cancel */}
        <View style={styles.bottomButtons}>
          <TouchableOpacity
            activeOpacity={0.85}
            style={[styles.finishBtn, { backgroundColor: theme.primary }]}
            onPress={handleFinish}
          >
            <Text style={styles.finishBtnText}>FINISH & SAVE WORKOUT</Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.7}
            style={[styles.cancelBtn, { borderColor: theme.dangerSoft }]}
            onPress={handleCancel}
          >
            <Text style={[styles.cancelBtnText, { color: theme.danger }]}>Discard Workout</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Circular Rest Timer Modal */}
      <RestTimerModal
        visible={restTimerVisible}
        initialSeconds={restSeconds}
        onClose={() => setRestTimerVisible(false)}
      />
      <WeightPickerModal
        visible={!!weightPick}
        exerciseName={weightPick?.name || ''}
        equipment={weightPick?.equipment}
        setNumber={weightPick?.setNumber || 1}
        initialKg={weightPick?.kg || 0}
        onClose={() => setWeightPick(null)}
        onApply={(kg, toRemaining) => {
          if (!weightPick) return;
          const exLog = activeWorkout?.exercises.find(e => e.exerciseId === weightPick.exerciseId);
          logSetToActiveWorkout(weightPick.exerciseId, { id: weightPick.setId, weightKg: kg });
          if (toRemaining && exLog) {
            exLog.sets
              .filter(s => s.setNumber > weightPick.setNumber && !s.isCompleted)
              .forEach(s => logSetToActiveWorkout(weightPick.exerciseId, { id: s.id, weightKg: kg }));
          }
          setWeightPick(null);
        }}
      />
      {howToExercise ? (
        <ExerciseDetailModal visible exercise={howToExercise} onClose={() => setHowToExercise(null)} />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  targetText: { fontSize: 12, fontWeight: '800', marginTop: 2 },
  suggestionText: { fontSize: 12, fontWeight: '700', marginTop: 3, lineHeight: 16 },
  removeHint: {
    fontSize: 9,
    fontWeight: '600',
    marginTop: 1,
  },
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 54,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  backBtn: {
    padding: 6,
  },
  backBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  headerCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  headerTitle: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  restHeaderBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  restHeaderBtnText: {
    fontSize: 11,
    fontWeight: '800',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 50,
  },
  infoBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 16,
  },
  sessionTitle: {
    fontSize: 16,
    fontWeight: '900',
  },
  sessionTime: {
    fontSize: 11,
    marginTop: 2,
  },
  volumeBadge: {
    alignItems: 'flex-end',
  },
  volumeNumber: {
    fontSize: 20,
    fontWeight: '900',
  },
  volumeLabel: {
    fontSize: 9,
    fontWeight: '800',
  },
  exerciseCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    marginBottom: 14,
  },
  weightBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  weightText: {
    fontSize: 16,
    fontWeight: '800',
  },
  weightCaret: {
    fontSize: 10,
    marginTop: 2,
  },
  lightHint: {
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginTop: 8,
  },
  lightHintTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  lightHintText: {
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
  howToLink: {
    fontSize: 12.5,
    fontWeight: '800',
    marginTop: 4,
  },
  exCardHeader: {
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  muscleTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    alignSelf: 'flex-start',
    marginBottom: 4,
  },
  muscleTagText: {
    fontSize: 9,
    fontWeight: '800',
  },
  exName: {
    fontSize: 16,
    fontWeight: '800',
  },
  timerPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  timerPillText: {
    fontSize: 10,
    fontWeight: '800',
  },
  tableHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
    marginBottom: 6,
  },
  tableColHeader: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderWidth: 1,
    marginVertical: 4,
  },
  setNumCol: {
    fontSize: 13,
    fontWeight: '800',
  },
  prevCol: {
    fontSize: 11,
  },
  numInput: {
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '800',
  },
  checkBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBtnText: {
    fontSize: 14,
    fontWeight: '900',
  },
  addSetBtn: {
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    marginTop: 8,
  },
  addSetBtnText: {
    fontSize: 11,
    fontWeight: '800',
  },
  addMoreExBtn: {
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    marginVertical: 10,
  },
  addMoreExBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  bottomButtons: {
    gap: 10,
    marginTop: 14,
  },
  finishBtn: {
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
  },
  finishBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  cancelBtn: {
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  emptyEmoji: {
    fontSize: 48,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 6,
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 20,
  },
  backHomeBtn: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  backHomeBtnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '800',
  },
});
