import React from 'react';
import { Text, View } from 'react-native';
import { TouchableOpacity } from '../../components/Touchable';
import { Empty, money } from '../../components/UI';
import { AppIcon } from '../../components/AppIcon';
import { styles } from '../PlannerScreen.styles';

export type GoalsSectionProps = {
  theme: import('../../theme/appTheme').AppTheme;
  state: import('../../types/index').HisabState;
  activeGoalsCount: number;
  totalGoalsSaved: number;
  setGoalModalVisible: React.Dispatch<React.SetStateAction<boolean>>;
  contributeGoal: (goal: import('../../types/index').SavingsGoal) => void;
  patch: import('../../types/index').HisabPatch | undefined;
  openEditGoal: (goal: import('../../types/index').SavingsGoal) => void;
  removeGoal: (id: string) => void;
};

export function GoalsSection({ theme, state, activeGoalsCount, totalGoalsSaved, setGoalModalVisible, contributeGoal, patch, openEditGoal, removeGoal }: GoalsSectionProps) {
  return (
    <View style={styles.sectionContainer}>
      {/* Action Header */}
      <View style={styles.sectionHeadRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.sectionHeading, { color: theme.text }]}>Savings Goals</Text>
          <Text style={[styles.sectionSubHeading, { color: theme.muted }]}>
            {state.savingsGoals.length ? `${activeGoalsCount} active • ${money(totalGoalsSaved, state.currency)} saved` : 'Set milestones & achieve targets'}
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => setGoalModalVisible(true)}
          style={[styles.actionHeaderBtn, { backgroundColor: theme.primary }]}
          activeOpacity={0.8}
        >
          <AppIcon name="plus" size={15} color="#ffffff" />
          <Text style={styles.actionHeaderBtnText}>New Goal</Text>
        </TouchableOpacity>
      </View>
    
      {/* Goals List */}
      <View style={styles.listContainer}>
        {state.savingsGoals.length ? (
          state.savingsGoals.map(goal => {
            const isCompleted = goal.currentAmount >= goal.targetAmount;
            const progressPct = goal.targetAmount > 0 ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100)) : 0;
            const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
    
            return (
              <View key={goal.id} style={[styles.goalCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                {/* Goal Card Head */}
                <View style={styles.goalHead}>
                  <View style={[styles.goalIconBox, { backgroundColor: isCompleted ? theme.successSoft : theme.primarySoft }]}>
                    <AppIcon name="planner" size={17} color={isCompleted ? theme.success : theme.primary} />
                  </View>
                  <View style={styles.goalHeadMain}>
                    <Text style={[styles.goalTitle, { color: theme.text }]} numberOfLines={1}>
                      {goal.name}
                    </Text>
                    <Text style={[styles.goalTargetDate, { color: theme.muted }]}>
                      {goal.targetDate ? `Target: ${goal.targetDate}` : 'No deadline'}
                    </Text>
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: isCompleted ? theme.successSoft : theme.primarySoft }]}>
                    <View style={[styles.statusDot, { backgroundColor: isCompleted ? theme.success : theme.primary }]} />
                    <Text style={[styles.statusBadgeText, { color: isCompleted ? theme.success : theme.primary }]}>
                      {isCompleted ? 'COMPLETED' : `${progressPct}%`}
                    </Text>
                  </View>
                </View>
    
                {/* Progress Bar */}
                <View style={styles.goalTrackWrap}>
                  <View style={[styles.goalTrackBg, { backgroundColor: theme.input }]}>
                    <View
                      style={[
                        styles.goalTrackFill,
                        {
                          width: `${progressPct}%`,
                          backgroundColor: isCompleted ? theme.success : theme.primary,
                        },
                      ]}
                    />
                  </View>
                  <View style={styles.goalProgressAmounts}>
                    <Text style={[styles.goalSavedAmount, { color: theme.success }]}>
                      Saved: {money(goal.currentAmount, state.currency)}
                    </Text>
                    <Text style={[styles.goalTargetAmount, { color: theme.muted }]}>
                      Target: {money(goal.targetAmount, state.currency)}
                    </Text>
                  </View>
                </View>
    
                {/* Meta Row */}
                <View style={styles.metaRow}>
                  <View style={[styles.metaPill, { backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft }]}>
                    <Text style={[styles.metaLabel, { color: theme.subtle }]}>Monthly Contribution</Text>
                    <Text style={[styles.metaVal, { color: theme.text }]}>
                      {goal.monthlyContribution ? money(goal.monthlyContribution, state.currency) : 'Flexible'}
                    </Text>
                  </View>
                  <View style={[styles.metaPill, { backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft }]}>
                    <Text style={[styles.metaLabel, { color: theme.subtle }]}>Remaining</Text>
                    <Text style={[styles.metaVal, { color: isCompleted ? theme.success : theme.danger }]}>
                      {money(remaining, state.currency)}
                    </Text>
                  </View>
                </View>
    
                {/* Action Row */}
                <View style={styles.cardActionsRow}>
                  <TouchableOpacity
                    onPress={() => contributeGoal(goal)}
                    activeOpacity={0.8}
                    style={[styles.quickActionBtn, { backgroundColor: theme.successSoft, borderColor: theme.success }]}
                  >
                    <AppIcon name="plus" size={13} color={theme.success} />
                    <Text style={[styles.quickActionText, { color: theme.success }]}>
                      Deposit ({money(goal.monthlyContribution || Math.max(1, Math.round(goal.targetAmount * 0.05)), state.currency)})
                    </Text>
                  </TouchableOpacity>
    
                  {patch ? (
                    <TouchableOpacity
                      onPress={() => openEditGoal(goal)}
                      activeOpacity={0.8}
                      accessibilityLabel={`Edit ${goal.name}`}
                      style={[styles.deleteIconBtn, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
                    >
                      <AppIcon name="edit" size={14} color={theme.text} />
                    </TouchableOpacity>
                  ) : null}
    
                  <TouchableOpacity
                    onPress={() => removeGoal(goal.id)}
                    accessibilityLabel={`Delete ${goal.name}`}
                    activeOpacity={0.8}
                    style={[styles.deleteIconBtn, { backgroundColor: theme.dangerSoft, borderColor: theme.danger }]}
                  >
                    <AppIcon name="trash" size={14} color={theme.danger} />
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        ) : (
          <View style={[styles.emptyCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={[styles.emptyIconCircle, { backgroundColor: theme.primarySoft }]}>
              <AppIcon name="planner" size={26} color={theme.primary} />
            </View>
            <Text style={[styles.emptyTitle, { color: theme.text }]}>No Savings Goals Yet</Text>
            <Empty text="Create a goal for emergency funds, travel, or vehicle purchase." />
          </View>
        )}
      </View>
    </View>
  );
}
