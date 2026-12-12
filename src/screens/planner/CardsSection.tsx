import React from 'react';
import { Text, View } from 'react-native';
import { TouchableOpacity } from '../../components/Touchable';
import { Empty, money } from '../../components/UI';
import { AppIcon } from '../../components/AppIcon';
import { confirmDelete } from '../../utils/confirm';
import { styles } from '../PlannerScreen.styles';

export type CardsSectionProps = {
  theme: import('../../theme/appTheme').AppTheme;
  state: import('../../types/index').HisabState;
  totalCardOutstanding: number;
  setCardModalVisible: React.Dispatch<React.SetStateAction<boolean>>;
  getCreditCardSpend: (cardId: string) => number;
  getCardDues: (cardId: string) => number;
  setPayCard: React.Dispatch<React.SetStateAction<import('../../types/index').CreditCard | null>>;
  setPayAmount: React.Dispatch<React.SetStateAction<string>>;
  patch: import('../../types/index').HisabPatch | undefined;
  openEditCard: (card: import('../../types/index').CreditCard) => void;
  removeCreditCard: (id: string) => void;
};

export function CardsSection({ theme, state, totalCardOutstanding, setCardModalVisible, getCreditCardSpend, getCardDues, setPayCard, setPayAmount, patch, openEditCard, removeCreditCard }: CardsSectionProps) {
  return (
    <View style={styles.sectionContainer}>
      <View style={styles.sectionHeadRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.sectionHeading, { color: theme.text }]}>Credit Cards</Text>
          <Text style={[styles.sectionSubHeading, { color: theme.muted }]}>
            {state.creditCards.length ? `${state.creditCards.length} saved cards • ${money(totalCardOutstanding, state.currency)} total due` : 'Manage credit limits & billing cycles'}
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => setCardModalVisible(true)}
          style={[styles.actionHeaderBtn, { backgroundColor: theme.primary }]}
          activeOpacity={0.8}
        >
          <AppIcon name="plus" size={15} color="#ffffff" />
          <Text style={styles.actionHeaderBtnText}>New Card</Text>
        </TouchableOpacity>
      </View>
    
      <View style={styles.listContainer}>
        {state.creditCards.length ? (
          state.creditCards.map(card => {
            const spend = getCreditCardSpend(card.id);
            const totalDue = getCardDues(card.id);
            const limit = card.limit || Math.max(totalDue, 1);
            const usedPct = Math.min(100, Math.round((totalDue / limit) * 100));
            const availableLimit = Math.max(0, limit - totalDue);
    
            return (
              <View key={card.id} style={[styles.creditCardBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <View style={styles.ccHeadRow}>
                  <View style={styles.ccHeadMain}>
                    <View style={[styles.chipSymbol, { backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft }]}>
                      <AppIcon name="trading" size={15} color={theme.primary} />
                    </View>
                    <View>
                      <Text style={[styles.ccName, { color: theme.text }]}>{card.name}</Text>
                      <Text style={[styles.ccMasked, { color: theme.subtle }]}>•••• •••• •••• {card.id.slice(-4) || 'CARD'}</Text>
                    </View>
                  </View>
                  {card.bank ? (
                    <View style={[styles.bankTag, { backgroundColor: theme.primarySoft }]}>
                      <Text style={[styles.bankTagText, { color: theme.primary }]}>{card.bank.toUpperCase()}</Text>
                    </View>
                  ) : null}
                </View>
    
                {/* Due Amount Highlight Box */}
                <View style={[styles.ccDueBox, { backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.ccDueLabel, { color: theme.subtle }]}>TOTAL AMOUNT DUE</Text>
                    <Text style={[styles.ccDueAmount, { color: theme.text }]}>{money(totalDue, state.currency)}</Text>
                  </View>
                  <View style={[styles.ccDueDayTag, { backgroundColor: theme.surface, borderColor: theme.borderSoft }]}>
                    <Text style={[styles.ccDueDayText, { color: theme.warning }]}>Due: Day {card.dueDay}th</Text>
                  </View>
                </View>
    
                {/* Limit Progress */}
                <View style={styles.ccLimitWrap}>
                  <View style={[styles.ccLimitBg, { backgroundColor: theme.input }]}>
                    <View
                      style={[
                        styles.ccLimitFill,
                        {
                          width: `${usedPct}%`,
                          backgroundColor: usedPct > 80 ? theme.danger : usedPct > 50 ? theme.warning : theme.primary,
                        },
                      ]}
                    />
                  </View>
                  <View style={styles.ccLimitLabels}>
                    <Text style={[styles.ccLimitSub, { color: theme.subtle }]}>
                      Limit: {money(limit, state.currency)} ({usedPct}% used)
                    </Text>
                    <Text style={[styles.ccLimitSub, { color: theme.success }]}>
                      Avail: {money(availableLimit, state.currency)}
                    </Text>
                  </View>
                </View>
    
                {/* Actions */}
                <View style={styles.cardActionsRow}>
                  <TouchableOpacity
                    onPress={() => {
                      setPayCard(card);
                      setPayAmount(String(Math.round(totalDue)));
                    }}
                    disabled={!(totalDue > 0)}
                    activeOpacity={0.8}
                    style={[styles.quickActionBtn, { backgroundColor: theme.successSoft, borderColor: theme.success, opacity: totalDue > 0 ? 1 : 0.5 }]}
                  >
                    <AppIcon name="check" size={13} color={theme.success} />
                    <Text style={[styles.quickActionText, { color: theme.success }]}>
                      {totalDue > 0 ? `Pay bill (${money(totalDue, state.currency)})` : 'Nothing due'}
                    </Text>
                  </TouchableOpacity>
    
                  {patch ? (
                    <TouchableOpacity
                      onPress={() => openEditCard(card)}
                      activeOpacity={0.8}
                      accessibilityLabel={`Edit ${card.name}`}
                      style={[styles.deleteIconBtn, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
                    >
                      <AppIcon name="edit" size={14} color={theme.text} />
                    </TouchableOpacity>
                  ) : null}
    
                  <TouchableOpacity
                    onPress={() => confirmDelete(`card "${card.name}"`, () => removeCreditCard(card.id))}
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
              <AppIcon name="trading" size={26} color={theme.primary} />
            </View>
            <Text style={[styles.emptyTitle, { color: theme.text }]}>No Credit Cards Added</Text>
            <Empty text="Track balances, spends, and billing statements easily." />
          </View>
        )}
      </View>
    </View>
  );
}
