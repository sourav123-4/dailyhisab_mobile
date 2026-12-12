import { Deferred } from '../components/Deferred';
import React, { useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { TouchableOpacity } from '../components/Touchable';
import { KeyboardAvoidingView } from '../components/KeyboardAvoidingView';
import { useFitnessApp } from '../navigation/FitnessAppContext';
import { useAppMode } from '../navigation/AppModeContext';
import { useAppTheme } from '../theme/appTheme';
import { WeightTrendChart } from '../components/WeightTrendChart';
import { MacroPlanModal } from '../components/MacroPlanModal';
import { FoodScannerModal } from '../components/FoodScannerModal';
import { BodyStatsCard } from '../components/BodyStatsCard';
import { FoodMealLog, WeightGoal } from '../types/fitness';
import { AppIcon } from '../components/AppIcon';
import { useSheetBottomPadding } from '../components/useSheetBottomPadding';
import { MuscleGainPlanModal } from '../components/MuscleGainPlanModal';
import { dailyTargetsForGoal } from '../utils/musclePlan';
import { useTodayISO } from '../hooks/useTodayISO';
import { formatRecordDate, shiftDateISO } from '../utils/date';
import { waterOn } from '../utils/water';
import { longDate } from '../utils/fastFormat';
import { styles } from './WeightTrackerScreen.styles';

/** How many days back the food log can be opened, to add a meal that was missed. */
const MAX_FOOD_DAYS_BACK = 30;

export const WeightTrackerScreen = () => {
  const theme = useAppTheme();
  const sheetBottomPadding = useSheetBottomPadding();
  const { setAppMode } = useAppMode();
  const {
    profile,
    weightHistory,
    bodyMeasurements,
    meals,
    logWeight,
    updateWeight,
    deleteWeight,
    logMeasurement,
    logWater,
    deleteMeal,
    copyMealsTo,
    updateProfile,
  } = useFitnessApp();

  const [weightInputModal, setWeightInputModal] = useState(false);
  const [newWeight, setNewWeight] = useState(profile.currentWeightKg.toString());
  const [weightNotes, setWeightNotes] = useState('');
  const [macroModalVisible, setMacroModalVisible] = useState(false);
  const [measureModalVisible, setMeasureModalVisible] = useState(false);
  const [foodModalVisible, setFoodModalVisible] = useState(false);
  const [mealToEdit, setMealToEdit] = useState<FoodMealLog | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // The food card shows one day at a time: today, or an earlier day to add a meal that was missed.
  // Counted in days back from today, so it stays on today when the date changes overnight.
  const todayISO = useTodayISO();
  const [foodDaysBack, setFoodDaysBack] = useState(0);
  const foodDate = shiftDateISO(todayISO, -foodDaysBack);
  const isFoodToday = foodDaysBack === 0;
  const foodDayLabel = formatRecordDate(foodDate).label;
  const dayMeals = meals.filter(m => m.date === foodDate);
  const totalConsumedCalories = dayMeals.reduce((sum, m) => sum + (m.calories || 0), 0);
  const totalConsumedProtein = dayMeals.reduce((sum, m) => sum + (m.protein || 0), 0);
  const totalConsumedCarbs = dayMeals.reduce((sum, m) => sum + (m.carbs || 0), 0);
  const totalConsumedFats = dayMeals.reduce((sum, m) => sum + (m.fats || 0), 0);
  const dayWaterMl = waterOn(profile, foodDate);
  // The day before the one shown, so an empty day can start as a copy of it (same food most days).
  const prevFoodDate = shiftDateISO(foodDate, -1);
  const prevDayLabel = formatRecordDate(prevFoodDate).label;
  const prevDayMeals = meals.filter(m => m.date === prevFoodDate);
  const copyPrevDay = () => {
    const kcal = prevDayMeals.reduce((sum, m) => sum + (m.calories || 0), 0);
    Alert.alert(
      `Copy ${prevDayLabel.toLowerCase() === 'yesterday' ? "yesterday's" : `${prevDayLabel}'s`} meals?`,
      `${prevDayMeals.length} meal${prevDayMeals.length === 1 ? '' : 's'} (${kcal} kcal) will be added to ${isFoodToday ? 'today' : foodDayLabel}. You can edit or delete any of them after.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Copy', onPress: () => copyMealsTo(prevDayMeals, foodDate) },
      ],
    );
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 350));
    } finally {
      setIsRefreshing(false);
    }
  };

  // Measurement form state
  const [bicepsL, setBicepsL] = useState('');
  const [bicepsR, setBicepsR] = useState('');
  const [chest, setChest] = useState('');
  const [waist, setWaist] = useState('');
  const [thighs, setThighs] = useState('');

  // Start the form from the last saved measurement, so a save never writes made-up numbers.
  const openMeasureForm = () => {
    const last = bodyMeasurements[0];
    const v = (n?: number) => (n ? String(n) : '');
    setBicepsL(v(last?.bicepsLeftCm));
    setBicepsR(v(last?.bicepsRightCm));
    setChest(v(last?.chestCm));
    setWaist(v(last?.waistCm));
    setThighs(v(last?.thighsCm));
    setMeasureModalVisible(true);
  };

  // BMI Calculation
  const heightM = (profile.heightCm || 178) / 100;
  const bmi = (profile.currentWeightKg / (heightM * heightM)).toFixed(1);

  const [editingWeightId, setEditingWeightId] = useState<string | null>(null);

  const handleSaveWeight = async () => {
    const w = parseFloat(newWeight);
    if (!w || isNaN(w)) return;
    if (editingWeightId) await updateWeight(editingWeightId, w, weightNotes);
    else await logWeight(w, weightNotes);
    setWeightInputModal(false);
    setEditingWeightId(null);
    setWeightNotes('');
  };

  const closeWeightModal = () => {
    setWeightInputModal(false);
    if (editingWeightId) {
      setEditingWeightId(null);
      setWeightNotes('');
      setNewWeight(profile.currentWeightKg.toString());
    }
  };

  const openEditWeight = (entry: { id: string; weightKg: number; notes?: string }) => {
    setEditingWeightId(entry.id);
    setNewWeight(String(entry.weightKg));
    setWeightNotes(entry.notes || '');
    setWeightInputModal(true);
  };

  const confirmDeleteWeight = (entry: { id: string; weightKg: number; date: string }) => {
    Alert.alert('Delete this weigh-in?', `${entry.weightKg} ${profile.unit} on ${entry.date}`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteWeight(entry.id) },
    ]);
  };

  const handleSaveMeasurement = async () => {
    if (![bicepsL, bicepsR, chest, waist, thighs].some(x => parseFloat(x) > 0)) {
      Alert.alert('Nothing to save', 'Enter at least one measurement in cm.');
      return;
    }
    await logMeasurement({
      bicepsLeftCm: parseFloat(bicepsL) || 0,
      bicepsRightCm: parseFloat(bicepsR) || 0,
      chestCm: parseFloat(chest) || 0,
      waistCm: parseFloat(waist) || 0,
      thighsCm: parseFloat(thighs) || 0,
    });
    setMeasureModalVisible(false);
    Alert.alert('✅ Saved!', 'Body measurements updated successfully.');
  };

  const [gainPlanVisible, setGainPlanVisible] = useState(false);

  // Switching goal recalculates the daily calorie, macro and water targets for that goal.
  const selectGoal = (goal: WeightGoal) => {
    const t = dailyTargetsForGoal({ ...profile, fitnessGoal: goal }, goal);
    updateProfile({
      fitnessGoal: goal,
      targetCalories: t.calories,
      targetProteinGrams: t.proteinG,
      targetCarbsGrams: t.carbsG,
      targetFatsGrams: t.fatsG,
      dailyWaterTargetMl: t.waterMl,
    });
    const label = goalsList.find(g => g.id === goal)?.label || 'New goal';
    const summary = `Your daily targets are now ${t.calories} kcal, ${t.proteinG} g protein, ${t.carbsG} g carbs and ${t.fatsG} g fats.`;
    if (goal === 'weight_gain') {
      Alert.alert(`${label} ✅`, `${summary}\n\nOpen the Muscle Gain plan for your meals and a weekly workout split.`, [
        { text: 'Later', style: 'cancel' },
        { text: 'Open plan', onPress: () => setGainPlanVisible(true) },
      ]);
    } else {
      Alert.alert(`${label} ✅`, summary);
    }
  };

  const goalsList: { id: WeightGoal; label: string; emoji: string }[] = [
    { id: 'weight_loss', label: 'Lose fat', emoji: '🔥' },
    { id: 'weight_gain', label: 'Gain weight', emoji: '💪' },
    { id: 'muscle_gain', label: 'Lean muscle', emoji: '⚡' },
    { id: 'maintenance', label: 'Stay fit', emoji: '⚖️' },
  ];

  const waterPercent = Math.min(
    100,
    Math.round((dayWaterMl / (profile.dailyWaterTargetMl || 3000)) * 100)
  );

  const caloriePercent = Math.min(
    100,
    Math.round((totalConsumedCalories / (profile.targetCalories || 2500)) * 100)
  );
  const proteinPercent = Math.min(
    100,
    Math.round((totalConsumedProtein / (profile.targetProteinGrams || 150)) * 100)
  );
  const carbsPercent = Math.min(
    100,
    Math.round((totalConsumedCarbs / (profile.targetCarbsGrams || 250)) * 100)
  );
  const fatsPercent = Math.min(
    100,
    Math.round((totalConsumedFats / (profile.targetFatsGrams || 70)) * 100)
  );

  const weightDelta = (profile.currentWeightKg - profile.targetWeightKg).toFixed(1);

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      {/* Toolbar under the shared TitanFit header */}
      <View style={[styles.header, { borderBottomColor: theme.borderSoft, paddingTop: 10 }]}>
        <View style={styles.headerBottomRow}>
          <Text style={[styles.toolbarCaption, { color: theme.muted }]} numberOfLines={1}>Weight, meals & macros</Text>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <TouchableOpacity
              activeOpacity={0.8}
              style={[styles.logWeightBtn, { backgroundColor: theme.primary }]}
              onPress={() => setWeightInputModal(true)}
            >
              <Text style={styles.logWeightBtnText}>+ Log Weight</Text>
            </TouchableOpacity>

            <View style={[styles.targetPill, { backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft }]}>
              <Text style={[styles.targetPillLabel, { color: theme.muted }]}>TARGET</Text>
              <Text style={[styles.targetPillVal, { color: theme.primary }]}>{profile.targetWeightKg} kg</Text>
            </View>
          </View>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={theme.primary}
            colors={[theme.primary]}
          />
        }
      >
        {/* Goal Mode Switcher Pills */}
        <View style={styles.goalSection}>
          <Text style={[styles.sectionLabel, { color: theme.muted }]}>YOUR GOAL</Text>
          <View style={styles.goalsRow}>
            {goalsList.map((g) => {
              const isSelected = profile.fitnessGoal === g.id;
              return (
                <TouchableOpacity
                  key={g.id}
                  activeOpacity={0.75}
                  style={[
                    styles.goalPill,
                    {
                      backgroundColor: isSelected ? theme.primary : theme.surface,
                      borderColor: isSelected ? theme.primary : theme.borderSoft,
                    },
                  ]}
                  onPress={() => !isSelected && selectGoal(g.id)}
                >
                  <Text style={styles.goalEmoji}>{g.emoji}</Text>
                  <Text
                    style={[
                      styles.goalLabel,
                      { color: isSelected ? '#ffffff' : theme.text, fontWeight: isSelected ? '800' : '500' },
                    ]}
                  >
                    {g.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <BodyStatsCard style={{ marginHorizontal: 0 }} />

        {/* Weight Trend Progress Chart */}
        <WeightTrendChart
          entries={weightHistory}
          startWeight={profile.startWeightKg}
          targetWeight={profile.targetWeightKg}
          currentWeight={profile.currentWeightKg}
          unit={profile.unit}
          goal={profile.fitnessGoal}
        />

        {/* Quick Body Stats & Metrics */}
        <View style={styles.metricsGrid}>
          <View style={[styles.metricCard, { backgroundColor: theme.surface, borderColor: theme.borderSoft }]}>
            <Text style={[styles.metricLabel, { color: theme.muted }]}>BMI</Text>
            <Text style={[styles.metricValue, { color: theme.accent }]}>{bmi}</Text>
            <Text style={[styles.metricSub, { color: theme.subtle }]}>
              {parseFloat(bmi) < 18.5 ? 'Underweight' : parseFloat(bmi) < 25 ? 'Healthy range' : 'Overweight'}
            </Text>
          </View>

          <View style={[styles.metricCard, { backgroundColor: theme.surface, borderColor: theme.borderSoft }]}>
            <Text style={[styles.metricLabel, { color: theme.muted }]}>CALORIES</Text>
            <Text style={[styles.metricValue, { color: theme.primary }]}>{profile.targetCalories}</Text>
            <Text style={[styles.metricSub, { color: theme.subtle }]}>kcal / day</Text>
          </View>

          <View style={[styles.metricCard, { backgroundColor: theme.surface, borderColor: theme.borderSoft }]}>
            <Text style={[styles.metricLabel, { color: theme.muted }]}>PROTEIN</Text>
            <Text style={[styles.metricValue, { color: theme.success }]}>{profile.targetProteinGrams}g</Text>
            <Text style={[styles.metricSub, { color: theme.subtle }]}>
              {profile.currentWeightKg > 0 ? `${(profile.targetProteinGrams / profile.currentWeightKg).toFixed(1)} g per kg` : 'per day'}
            </Text>
          </View>
        </View>

        {/* Below the top of the screen: drawn a frame after the page opens. */}
        <Deferred minHeight={800}>
        {/* Nutrition Plan Banner */}
        <TouchableOpacity
          activeOpacity={0.8}
          style={[styles.macroBanner, { backgroundColor: theme.surfaceAlt, borderColor: theme.primary }]}
          onPress={() => setMacroModalVisible(true)}
        >
          <View style={{ flex: 1 }}>
            <Text style={[styles.macroBannerTitle, { color: theme.text }]}>
              📊 Calories & macros
            </Text>
            <Text style={[styles.macroBannerSub, { color: theme.muted }]}>
              Protein: {profile.targetProteinGrams}g • Carbs: {profile.targetCarbsGrams}g • Fats: {profile.targetFatsGrams}g
            </Text>
          </View>
          <Text style={[styles.macroBannerArrow, { color: theme.primary }]}>Customize ➔</Text>
        </TouchableOpacity>

        {/* WHAT I EAT - TODAY'S MEAL & MACRO TRACKER */}
        <View style={[styles.foodCard, { backgroundColor: theme.surface, borderColor: theme.borderSoft }]}>
          <View style={styles.foodCardHeader}>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={{ fontSize: 16 }}>🍽️</Text>
                <Text style={[styles.foodCardTitle, { color: theme.text }]}>
                  {isFoodToday ? "Today's food" : foodDaysBack === 1 ? "Yesterday's food" : `Food on ${foodDayLabel}`}
                </Text>
              </View>
              <Text style={[styles.foodCardSubtitle, { color: theme.muted }]}>
                {isFoodToday
                  ? 'Log meals by photo or by name to count calories and protein'
                  : 'Add anything you missed on this day'}
              </Text>
            </View>

            <TouchableOpacity
              activeOpacity={0.8}
              style={[styles.addMealBtn, { backgroundColor: theme.primary }]}
              onPress={() => setFoodModalVisible(true)}
            >
              <Text style={styles.addMealBtnText}>{isFoodToday ? '+ Log Meal / Scan' : `+ Add to ${foodDayLabel}`}</Text>
            </TouchableOpacity>
          </View>

          {/* Day picker: go back to an earlier day to log a meal that was missed */}
          <View style={[styles.dayPicker, { backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft }]}>
            <TouchableOpacity
              style={[styles.dayPickerArrow, foodDaysBack >= MAX_FOOD_DAYS_BACK && styles.dayPickerArrowOff]}
              onPress={() => setFoodDaysBack(d => Math.min(MAX_FOOD_DAYS_BACK, d + 1))}
              disabled={foodDaysBack >= MAX_FOOD_DAYS_BACK}
              accessibilityRole="button"
              accessibilityLabel="Previous day"
              hitSlop={8}
            >
              <AppIcon name="chevron-left" size={18} color={theme.text} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.dayPickerCenter}
              onPress={() => setFoodDaysBack(0)}
              disabled={isFoodToday}
              accessibilityRole="button"
              accessibilityLabel={isFoodToday ? 'Showing today' : `Showing ${foodDayLabel}. Go back to today`}
            >
              <Text style={[styles.dayPickerLabel, { color: theme.text }]}>{foodDayLabel}</Text>
              {!isFoodToday && (
                <Text style={[styles.dayPickerHint, { color: theme.primary }]}>Back to today</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.dayPickerArrow, isFoodToday && styles.dayPickerArrowOff]}
              onPress={() => setFoodDaysBack(d => Math.max(0, d - 1))}
              disabled={isFoodToday}
              accessibilityRole="button"
              accessibilityLabel="Next day"
              hitSlop={8}
            >
              <AppIcon name="chevron-right" size={18} color={theme.text} />
            </TouchableOpacity>
          </View>

          {/* Calorie Goal Progress Bar */}
          <View style={[styles.calorieProgressBox, { backgroundColor: theme.surfaceAlt }]}>
            <View style={styles.calorieProgressTop}>
              <Text style={[styles.calorieProgressLabel, { color: theme.text }]}>
                🔥 Calories {isFoodToday ? 'today' : foodDaysBack === 1 ? 'yesterday' : `on ${foodDayLabel}`}
              </Text>
              <Text style={[styles.calorieProgressValues, { color: theme.primary }]}>
                {totalConsumedCalories} <Text style={{ color: theme.muted, fontSize: 12 }}>/ {profile.targetCalories} kcal ({caloriePercent}%)</Text>
              </Text>
            </View>
            <View style={[styles.progressBarTrack, { backgroundColor: theme.bg }]}>
              <View
                style={[
                  styles.progressBarFill,
                  { width: `${caloriePercent}%`, backgroundColor: theme.primary },
                ]}
              />
            </View>
          </View>

          {/* 3 Macro Gauges: Protein, Carbs, Fats */}
          <View style={styles.macroMiniGauges}>
            <View style={[styles.macroGaugeCard, { backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft }]}>
              <Text style={[styles.macroGaugeTitle, { color: theme.accent }]}>🍗 PROTEIN</Text>
              <Text style={[styles.macroGaugeVal, { color: theme.text }]}>
                {totalConsumedProtein}g <Text style={{ color: theme.muted, fontSize: 10 }}>/ {profile.targetProteinGrams}g</Text>
              </Text>
              <View style={[styles.miniBarTrack, { backgroundColor: theme.bg }]}>
                <View style={[styles.miniBarFill, { width: `${proteinPercent}%`, backgroundColor: theme.accent }]} />
              </View>
            </View>

            <View style={[styles.macroGaugeCard, { backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft }]}>
              <Text style={[styles.macroGaugeTitle, { color: theme.success }]}>🌾 CARBS</Text>
              <Text style={[styles.macroGaugeVal, { color: theme.text }]}>
                {totalConsumedCarbs}g <Text style={{ color: theme.muted, fontSize: 10 }}>/ {profile.targetCarbsGrams}g</Text>
              </Text>
              <View style={[styles.miniBarTrack, { backgroundColor: theme.bg }]}>
                <View style={[styles.miniBarFill, { width: `${carbsPercent}%`, backgroundColor: theme.success }]} />
              </View>
            </View>

            <View style={[styles.macroGaugeCard, { backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft }]}>
              <Text style={[styles.macroGaugeTitle, { color: '#FF0055' }]}>🥑 FATS</Text>
              <Text style={[styles.macroGaugeVal, { color: theme.text }]}>
                {totalConsumedFats}g <Text style={{ color: theme.muted, fontSize: 10 }}>/ {profile.targetFatsGrams}g</Text>
              </Text>
              <View style={[styles.miniBarTrack, { backgroundColor: theme.bg }]}>
                <View style={[styles.miniBarFill, { width: `${fatsPercent}%`, backgroundColor: '#FF0055' }]} />
              </View>
            </View>
          </View>

          {/* Meals List Header */}
          <View style={styles.mealListHeader}>
            <Text style={[styles.mealListTitle, { color: theme.muted }]}>MEALS · {foodDayLabel.toUpperCase()} · {dayMeals.length}</Text>
          </View>

          {/* Meals items */}
          {dayMeals.length === 0 ? (
            <TouchableOpacity
              style={[styles.emptyMealBox, { backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft }]}
              onPress={() => setFoodModalVisible(true)}
              activeOpacity={0.7}
            >
              <Text style={{ fontSize: 28, marginBottom: 6 }}>🥗</Text>
              <Text style={[styles.emptyMealTitle, { color: theme.text }]}>{isFoodToday ? 'No meals logged yet today' : `No meals logged for ${foodDaysBack === 1 ? 'yesterday' : foodDayLabel}`}</Text>
              <Text style={[styles.emptyMealSub, { color: theme.muted }]}>
                {isFoodToday
                  ? 'Tap here to log a meal from a photo or by typing what you ate.'
                  : 'Tap here to add a meal you ate on this day.'}
              </Text>
            </TouchableOpacity>
          ) : null}
          {dayMeals.length === 0 && prevDayMeals.length > 0 ? (
            <TouchableOpacity
              style={[styles.copyDayBtn, { borderColor: theme.primary }]}
              onPress={copyPrevDay}
              activeOpacity={0.75}
              accessibilityRole="button"
            >
              <AppIcon name="refresh" size={14} color={theme.primary} />
              <Text style={[styles.copyDayText, { color: theme.primary }]}>
                Same as {prevDayLabel.toLowerCase() === 'yesterday' ? 'yesterday' : prevDayLabel} · copy {prevDayMeals.length} meal{prevDayMeals.length === 1 ? '' : 's'}
              </Text>
            </TouchableOpacity>
          ) : null}
          {dayMeals.length === 0 ? null : (
            <View style={styles.mealsList}>
              {dayMeals.map((meal) => {
                const mealIcons: Record<string, string> = {
                  breakfast: '🍳',
                  lunch: '🥗',
                  dinner: '🥩',
                  snack: '🍎',
                };
                return (
                  <View
                    key={meal.id}
                    style={[styles.mealItemRow, { backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft }]}
                  >
                    {meal.imageUri ? (
                      <Image source={{ uri: meal.imageUri }} style={styles.mealItemThumb} />
                    ) : (
                      <View style={[styles.mealIconPlaceholder, { backgroundColor: theme.bg }]}>
                        <Text style={{ fontSize: 20 }}>{mealIcons[meal.mealType] || '🍽️'}</Text>
                      </View>
                    )}

                    <View style={styles.mealItemDetails}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                        <Text style={[styles.mealCategoryTag, { color: theme.primary }]}>
                          {mealIcons[meal.mealType] || ''} {meal.mealType.toUpperCase()}
                        </Text>
                        {meal.timestamp ? (
                          <Text style={[styles.mealTimeText, { color: theme.muted }]}>• {meal.timestamp}</Text>
                        ) : null}
                      </View>
                      <Text style={[styles.mealItemName, { color: theme.text }]} numberOfLines={1}>
                        {meal.name}
                      </Text>
                      <Text style={[styles.mealItemPortion, { color: theme.muted }]} numberOfLines={1}>
                        {meal.portion}
                      </Text>
                      <View style={styles.mealItemMacroRow}>
                        <View style={styles.calorieBadge}>
                          <Text style={styles.calorieBadgeText}>🔥 {meal.calories} kcal</Text>
                        </View>
                        <Text style={[styles.macroPillText, { color: theme.accent }]}>P: {meal.protein}g</Text>
                        <Text style={[styles.macroPillText, { color: theme.success }]}>C: {meal.carbs}g</Text>
                        <Text style={[styles.macroPillText, { color: '#FF0055' }]}>F: {meal.fats}g</Text>
                      </View>
                    </View>

                    <View style={styles.mealActions}>
                      <TouchableOpacity
                        style={styles.deleteMealBtn}
                        onPress={() => {
                          setMealToEdit(meal);
                          setFoodModalVisible(true);
                        }}
                        accessibilityLabel={`Edit ${meal.name}`}
                      >
                        <AppIcon name="edit" size={15} color={theme.primary} />
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.deleteMealBtn}
                        accessibilityLabel={`Delete ${meal.name}`}
                        onPress={() => {
                          Alert.alert(
                            'Delete Meal',
                            `Remove "${meal.name}" from your food log for ${isFoodToday ? 'today' : foodDaysBack === 1 ? 'yesterday' : foodDayLabel}?`,
                            [
                              { text: 'Cancel', style: 'cancel' },
                              { text: 'Delete', style: 'destructive', onPress: () => deleteMeal(meal.id) },
                            ]
                          );
                        }}
                      >
                        <AppIcon name="trash" size={15} color={theme.danger} />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {/* Water / Hydration Tracker */}
        <View style={[styles.waterCard, { backgroundColor: theme.surface, borderColor: theme.borderSoft }]}>
          <View style={styles.waterHeader}>
            <View>
              <Text style={[styles.waterTitle, { color: theme.text }]}>
                💧 Water{isFoodToday ? '' : ` · ${foodDayLabel}`}
              </Text>
              <Text style={[styles.waterSub, { color: theme.muted }]}>
                {dayWaterMl} / {profile.dailyWaterTargetMl} ml ({waterPercent}%)
              </Text>
            </View>

            <View style={styles.waterActionRow}>
              {dayWaterMl > 0 && (
                <TouchableOpacity
                  activeOpacity={0.7}
                  style={[styles.waterBtn, { backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft }]}
                  onPress={() => logWater(-250, foodDate)}
                  accessibilityLabel="Remove 250 ml"
                >
                  <Text style={[styles.waterBtnText, { color: theme.muted }]}>−250</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                activeOpacity={0.7}
                style={[styles.waterBtn, { backgroundColor: theme.surfaceAlt, borderColor: theme.accent }]}
                onPress={() => logWater(250, foodDate)}
              >
                <Text style={[styles.waterBtnText, { color: theme.accent }]}>+250ml</Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.7}
                style={[styles.waterBtn, { backgroundColor: theme.surfaceAlt, borderColor: theme.accent }]}
                onPress={() => logWater(500, foodDate)}
              >
                <Text style={[styles.waterBtnText, { color: theme.accent }]}>+500ml</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Water Progress Bar */}
          <View style={[styles.waterBarTrack, { backgroundColor: theme.surfaceAlt }]}>
            <View style={[styles.waterBarFill, { width: `${waterPercent}%`, backgroundColor: theme.accent }]} />
          </View>
        </View>

        {/* Body Circumference Measurements */}
        <View style={[styles.measureCard, { backgroundColor: theme.surface, borderColor: theme.borderSoft }]}>
          <View style={styles.measureHeader}>
            <View>
              <Text style={[styles.measureTitle, { color: theme.text }]}>📏 Body measurements</Text>
              <Text style={[styles.measureSub, { color: theme.muted }]}>Track arms, chest and waist over time</Text>
            </View>
            <TouchableOpacity
              style={[styles.measureEditBtn, { backgroundColor: theme.surfaceAlt }]}
              onPress={openMeasureForm}
            >
              <Text style={[styles.measureEditText, { color: theme.accent }]}>+ Update</Text>
            </TouchableOpacity>
          </View>

          {bodyMeasurements.length > 0 && (
            <View style={styles.measureGrid}>
              <View style={[styles.measureItem, { backgroundColor: theme.surfaceAlt }]}>
                <Text style={[styles.measureItemLabel, { color: theme.muted }]}>Left Bicep</Text>
                <Text style={[styles.measureItemVal, { color: theme.text }]}>
                  {bodyMeasurements[0].bicepsLeftCm || '—'} cm
                </Text>
              </View>
              <View style={[styles.measureItem, { backgroundColor: theme.surfaceAlt }]}>
                <Text style={[styles.measureItemLabel, { color: theme.muted }]}>Right Bicep</Text>
                <Text style={[styles.measureItemVal, { color: theme.text }]}>
                  {bodyMeasurements[0].bicepsRightCm || '—'} cm
                </Text>
              </View>
              <View style={[styles.measureItem, { backgroundColor: theme.surfaceAlt }]}>
                <Text style={[styles.measureItemLabel, { color: theme.muted }]}>Chest</Text>
                <Text style={[styles.measureItemVal, { color: theme.text }]}>
                  {bodyMeasurements[0].chestCm || '—'} cm
                </Text>
              </View>
              <View style={[styles.measureItem, { backgroundColor: theme.surfaceAlt }]}>
                <Text style={[styles.measureItemLabel, { color: theme.muted }]}>Waist</Text>
                <Text style={[styles.measureItemVal, { color: theme.text }]}>
                  {bodyMeasurements[0].waistCm || '—'} cm
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* Weight Log History */}
        {weightHistory.length > 0 ? (
          <Text style={[styles.historyHeading, { color: theme.text }]}>RECENT WEIGH-INS</Text>
        ) : null}
        {[...weightHistory].reverse().map((entry) => (
          <View
            key={entry.id}
            style={[styles.historyRow, { backgroundColor: theme.surface, borderColor: theme.borderSoft }]}
          >
            <View>
              <Text style={[styles.historyDate, { color: theme.text }]}>
                {longDate(entry.date)}
              </Text>
              <Text style={[styles.historyNotes, { color: theme.muted }]}>{entry.notes}</Text>
            </View>
            <View style={styles.historyRight}>
              <Text style={[styles.historyWeight, { color: theme.primary }]}>
                {entry.weightKg} {profile.unit}
              </Text>
              <TouchableOpacity
                onPress={() => openEditWeight(entry)}
                hitSlop={8}
                style={[styles.historyIconBtn, { backgroundColor: theme.surfaceAlt }]}
                accessibilityRole="button"
                accessibilityLabel={`Edit weigh-in of ${entry.date}`}
              >
                <AppIcon name="edit" size={13} color={theme.text} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => confirmDeleteWeight(entry)}
                hitSlop={8}
                style={[styles.historyIconBtn, { backgroundColor: theme.dangerSoft }]}
                accessibilityRole="button"
                accessibilityLabel={`Delete weigh-in of ${entry.date}`}
              >
                <AppIcon name="trash" size={13} color={theme.danger} />
              </TouchableOpacity>
            </View>
          </View>
        ))}
        </Deferred>
      </ScrollView>

      {/* Log Weight Modal */}
      <Modal visible={weightInputModal} transparent statusBarTranslucent navigationBarTranslucent animationType="slide" onRequestClose={closeWeightModal}>
        <KeyboardAvoidingView
          behavior="padding"
          style={styles.modalOverlay}
        >
          <View style={[styles.modalCard, { paddingBottom: sheetBottomPadding, backgroundColor: theme.surface, borderColor: theme.borderSoft }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>{editingWeightId ? 'EDIT WEIGH-IN' : "LOG TODAY'S WEIGHT"}</Text>

            <View style={styles.weightInputRow}>
              <TextInput
                style={[styles.weightNumInput, { color: theme.text, backgroundColor: theme.input, borderColor: theme.primary }]}
                keyboardType="numeric"
                value={newWeight}
                onChangeText={setNewWeight}
                autoFocus
              />
              <Text style={[styles.unitText, { color: theme.muted }]}>{profile.unit.toUpperCase()}</Text>
            </View>

            <TextInput
              style={[styles.notesInput, { color: theme.text, backgroundColor: theme.input, borderColor: theme.borderSoft }]}
              placeholder="Notes (e.g. Morning fasted, post-workout...)"
              placeholderTextColor={theme.subtle}
              value={weightNotes}
              onChangeText={setWeightNotes}
            />

            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                style={[styles.modalCancelBtn, { backgroundColor: theme.surfaceAlt }]}
                onPress={closeWeightModal}
              >
                <Text style={[styles.modalCancelText, { color: theme.muted }]}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalSaveBtn, { backgroundColor: theme.primary }]}
                onPress={handleSaveWeight}
              >
                <Text style={styles.modalSaveText}>SAVE ENTRY</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Measurements Modal */}
      <Modal visible={measureModalVisible} transparent statusBarTranslucent navigationBarTranslucent animationType="slide" onRequestClose={() => setMeasureModalVisible(false)}>
        <KeyboardAvoidingView
          behavior="padding"
          style={styles.modalOverlay}
        >
          <View style={[styles.modalCard, { paddingBottom: sheetBottomPadding, backgroundColor: theme.surface, borderColor: theme.borderSoft }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>LOG BODY MEASUREMENTS (CM)</Text>

            <ScrollView
              showsVerticalScrollIndicator={false}
              style={{ flexShrink: 1 }}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
            >
              <View style={styles.measFormRow}>
                <Text style={[styles.measFormLabel, { color: theme.text }]}>Left Bicep:</Text>
                <TextInput style={[styles.measInput, { color: theme.text, backgroundColor: theme.input }]} keyboardType="numeric" value={bicepsL} onChangeText={setBicepsL} />
              </View>

              <View style={styles.measFormRow}>
                <Text style={[styles.measFormLabel, { color: theme.text }]}>Right Bicep:</Text>
                <TextInput style={[styles.measInput, { color: theme.text, backgroundColor: theme.input }]} keyboardType="numeric" value={bicepsR} onChangeText={setBicepsR} />
              </View>

              <View style={styles.measFormRow}>
                <Text style={[styles.measFormLabel, { color: theme.text }]}>Chest:</Text>
                <TextInput style={[styles.measInput, { color: theme.text, backgroundColor: theme.input }]} keyboardType="numeric" value={chest} onChangeText={setChest} />
              </View>

              <View style={styles.measFormRow}>
                <Text style={[styles.measFormLabel, { color: theme.text }]}>Waist:</Text>
                <TextInput style={[styles.measInput, { color: theme.text, backgroundColor: theme.input }]} keyboardType="numeric" value={waist} onChangeText={setWaist} />
              </View>

              <View style={styles.measFormRow}>
                <Text style={[styles.measFormLabel, { color: theme.text }]}>Thighs:</Text>
                <TextInput style={[styles.measInput, { color: theme.text, backgroundColor: theme.input }]} keyboardType="numeric" value={thighs} onChangeText={setThighs} />
              </View>

              <View style={styles.modalBtnRow}>
                <TouchableOpacity style={[styles.modalCancelBtn, { backgroundColor: theme.surfaceAlt }]} onPress={() => setMeasureModalVisible(false)}>
                  <Text style={[styles.modalCancelText, { color: theme.muted }]}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.modalSaveBtn, { backgroundColor: theme.primary }]} onPress={handleSaveMeasurement}>
                  <Text style={styles.modalSaveText}>SAVE MEASUREMENTS</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Macro Plan Modal */}
      <MuscleGainPlanModal visible={gainPlanVisible} onClose={() => setGainPlanVisible(false)} />

      <MacroPlanModal
        visible={macroModalVisible}
        profile={profile}
        onClose={() => setMacroModalVisible(false)}
        onSaveTargets={async (targets) => {
          await updateProfile({
            targetCalories: targets.calories,
            targetProteinGrams: targets.protein,
            targetCarbsGrams: targets.carbs,
            targetFatsGrams: targets.fats,
          });
        }}
      />

      {/* Food Scanner & Meal Logger Modal */}
      <FoodScannerModal
        visible={foodModalVisible}
        editMeal={mealToEdit}
        logDate={foodDate}
        onClose={() => {
          setFoodModalVisible(false);
          setMealToEdit(null);
        }}
      />
    </View>
  );
};
