import React from 'react';
import { Text, View } from 'react-native';
import { TouchableOpacity } from '../../components/Touchable';
import { Empty, money } from '../../components/UI';
import { AppIcon } from '../../components/AppIcon';
import { confirmDelete } from '../../utils/confirm';
import { styles } from '../PlannerScreen.styles';

export type RecurringSectionProps = {
  theme: import('../../theme/appTheme').AppTheme;
  state: import('../../types/index').HisabState;
  activeRecCount: number;
  setRecModalVisible: React.Dispatch<React.SetStateAction<boolean>>;
  toggleRecurring: (id: string) => void;
  toggleRecurringAutoAdd: (id: string) => void;
  patch: import('../../types/index').HisabPatch | undefined;
  openEditRule: (rule: import('../../types/index').RecurringRule) => void;
  removeRecurring: (id: string) => void;
};

export function RecurringSection({ theme, state, activeRecCount, setRecModalVisible, toggleRecurring, toggleRecurringAutoAdd, patch, openEditRule, removeRecurring }: RecurringSectionProps) {
  return (
    <View style={styles.sectionContainer}>
      <View style={styles.sectionHeadRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.sectionHeading, { color: theme.text }]}>Recurring Rules</Text>
          <Text style={[styles.sectionSubHeading, { color: theme.muted }]}>
            {state.recurringRules.length ? `${activeRecCount} active subscriptions & repeat bills` : 'Automated recurring dues'}
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => setRecModalVisible(true)}
          style={[styles.actionHeaderBtn, { backgroundColor: theme.primary }]}
          activeOpacity={0.8}
        >
          <AppIcon name="plus" size={15} color="#ffffff" />
          <Text style={styles.actionHeaderBtnText}>New Rule</Text>
        </TouchableOpacity>
      </View>
    
      <View style={styles.listContainer}>
        {state.recurringRules.length ? (
          state.recurringRules.map(rule => (
            <View key={rule.id} style={[styles.recurringCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <View style={styles.recHead}>
                <View style={[styles.recIconBox, { backgroundColor: theme.primarySoft }]}>
                  <AppIcon name="bills" size={17} color={theme.primary} />
                </View>
                <View style={styles.recHeadMain}>
                  <Text style={[styles.recTitle, { color: theme.text }]} numberOfLines={1}>
                    {rule.title}
                  </Text>
                  <View style={styles.recTagRow}>
                    <View style={[styles.miniTag, { backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft }]}>
                      <Text style={[styles.miniTagText, { color: theme.muted }]}>{rule.category || 'Bills'}</Text>
                    </View>
                    <Text style={[styles.recDayText, { color: theme.muted }]}>
                      Day {rule.dayOfMonth}th • {rule.frequency}
                    </Text>
                  </View>
                </View>
                <View style={styles.recAmountWrap}>
                  <Text style={[styles.recAmountText, { color: theme.text }]}>{money(rule.amount, state.currency)}</Text>
                  <View style={[styles.statusBadge, { backgroundColor: rule.active ? theme.successSoft : theme.surfaceAlt }]}>
                    <View style={[styles.statusDot, { backgroundColor: rule.active ? theme.success : theme.subtle }]} />
                    <Text style={[styles.statusBadgeText, { color: rule.active ? theme.success : theme.subtle }]}>
                      {rule.active ? 'ACTIVE' : 'PAUSED'}
                    </Text>
                  </View>
                </View>
              </View>
    
              <View style={styles.cardActionsRow}>
                <TouchableOpacity
                  onPress={() => toggleRecurring(rule.id)}
                  activeOpacity={0.8}
                  style={[styles.quickActionBtn, { backgroundColor: rule.active ? theme.surfaceAlt : theme.successSoft, borderColor: rule.active ? theme.border : theme.success }]}
                >
                  <AppIcon name={rule.active ? 'close' : 'check'} size={12} color={rule.active ? theme.text : theme.success} />
                  <Text style={[styles.quickActionText, { color: rule.active ? theme.text : theme.success }]}>
                    {rule.active ? 'Pause Rule' : 'Resume Rule'}
                  </Text>
                </TouchableOpacity>
    
                {rule.frequency === 'monthly' ? (
                  <TouchableOpacity
                    onPress={() => toggleRecurringAutoAdd(rule.id)}
                    activeOpacity={0.8}
                    accessibilityRole="switch"
                    accessibilityState={{ checked: Boolean(rule.autoAdd) }}
                    accessibilityLabel={`Add ${rule.title} by itself on the due day`}
                    style={[styles.quickActionBtn, { backgroundColor: rule.autoAdd ? theme.primarySoft : theme.surfaceAlt, borderColor: rule.autoAdd ? theme.primary : theme.border }]}
                  >
                    <AppIcon name={rule.autoAdd ? 'check' : 'clock'} size={12} color={rule.autoAdd ? theme.primary : theme.text} />
                    <Text style={[styles.quickActionText, { color: rule.autoAdd ? theme.primary : theme.text }]}>
                      {rule.autoAdd ? 'Auto-add on' : 'Auto-add off'}
                    </Text>
                  </TouchableOpacity>
                ) : null}
    
                  {patch ? (
                  <TouchableOpacity
                    onPress={() => openEditRule(rule)}
                    activeOpacity={0.8}
                    accessibilityLabel={`Edit ${rule.title}`}
                    style={[styles.deleteIconBtn, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
                  >
                    <AppIcon name="edit" size={14} color={theme.text} />
                  </TouchableOpacity>
                ) : null}
    
                <TouchableOpacity
                  onPress={() => confirmDelete(`recurring payment "${rule.title}"`, () => removeRecurring(rule.id))}
                  activeOpacity={0.8}
                  style={[styles.deleteIconBtn, { backgroundColor: theme.dangerSoft, borderColor: theme.danger }]}
                >
                  <AppIcon name="trash" size={14} color={theme.danger} />
                </TouchableOpacity>
              </View>
            </View>
          ))
        ) : (
          <View style={[styles.emptyCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={[styles.emptyIconCircle, { backgroundColor: theme.primarySoft }]}>
              <AppIcon name="bills" size={26} color={theme.primary} />
            </View>
            <Text style={[styles.emptyTitle, { color: theme.text }]}>No Recurring Rules</Text>
            <Empty text="Save recurring expenses like WiFi, rent, and OTT subscriptions." />
          </View>
        )}
      </View>
    </View>
  );
}
