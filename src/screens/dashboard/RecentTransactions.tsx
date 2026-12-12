import React from 'react';
import { Alert, Text, View } from 'react-native';
import { TouchableOpacity } from '../../components/Touchable';
import { AppIcon } from '../../components/AppIcon';
import { money } from '../../components/UI';
import { Transaction } from '../../types';
import { formatRecordDate } from '../../utils/date';
import { styles } from '../DashboardScreen.styles';

export type RecentTransactionsProps = {
  theme: import('../../theme/appTheme').AppTheme;
  transactionsToDisplay: import('../../types/index').Transaction[];
  onOpenTab: ((tab: import('../../types/index').Tab) => void) | undefined;
  getCategoryVisual: (category: string, type: string, isDark: boolean) => { icon: string; emoji: string; bg: string; color: string; border: string; pillBg: string; pillColor: string; amountColor: string; };
  onSelectCategory: ((category: string) => void) | undefined;
  state: import('../../types/index').HisabState;
  editTransaction: ((tx: import('../../types/index').Transaction) => void) | undefined;
  removeTransaction: (id: string) => void;
};

export function RecentTransactions({ theme, transactionsToDisplay, onOpenTab, getCategoryVisual, onSelectCategory, state, editTransaction, removeTransaction }: RecentTransactionsProps) {
  return (
    <View
      style={[
        styles.sectionCard,
        {
          backgroundColor: theme.surface,
          borderColor: theme.borderSoft || theme.border,
        },
      ]}
    >
      <View style={styles.ledgerHeaderRow}>
        <View>
          <Text style={[styles.cardTitle, { color: theme.text }]}>
            Recent Transactions
          </Text>
          <Text style={[styles.cardHeaderSub, { color: theme.subtle }]}>
            {transactionsToDisplay.length > 0 ? 'Top 5 ledger records' : 'No records'}
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => onOpenTab?.('hisab')}
          style={[
            styles.viewAllPillBtn,
            {
              backgroundColor: theme.primarySoft,
              borderColor: theme.primarySoft,
            },
          ]}
          activeOpacity={0.7}
        >
          <Text
            style={[
              styles.viewAllPillText,
              { color: theme.primary },
            ]}
          >
            View All
          </Text>
          <AppIcon
            name="arrow-right"
            size={11}
            color={theme.primary}
          />
        </TouchableOpacity>
      </View>
    
      {/* Transactions List (Top 5) */}
      {transactionsToDisplay.length === 0 ? (
        <View style={{ paddingVertical: 24, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: theme.subtle, fontSize: 13, fontWeight: '600' }}>
            No transactions recorded yet
          </Text>
        </View>
      ) : (
        <View style={styles.ledgerList}>
          {transactionsToDisplay.slice(0, 5).map((tx, idx) => {
            const visual = getCategoryVisual(tx.category, tx.type, !!theme.dark);
            const isIncome = tx.type === 'income';
    
            return (
              <View
                key={tx.id || idx}
                style={[
                  styles.ledgerRowCard,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.borderSoft || theme.border,
                  },
                ]}
              >
                {/* Main Content Row */}
                <View style={styles.ledgerRowMain}>
                  {/* Left: Category Icon Avatar */}
                  <View
                    style={[
                      styles.txAvatarCircle,
                      {
                        backgroundColor: visual.bg,
                        borderColor: visual.border,
                      },
                    ]}
                  >
                    <Text style={styles.txAvatarEmoji}>{visual.emoji}</Text>
                  </View>
    
                  {/* Middle: Title, Category pill, Date, Notes */}
                  <View style={styles.ledgerTitleBlock}>
                    <Text
                      style={[styles.ledgerTitleText, { color: theme.text }]}
                      numberOfLines={1}
                    >
                      {tx.title}
                    </Text>
    
                    <View style={styles.ledgerMetaRow}>
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => onSelectCategory ? onSelectCategory(tx.category) : onOpenTab?.('hisab')}
                        style={[
                          styles.categoryPill,
                          {
                            backgroundColor: visual.pillBg,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.categoryPillText,
                            {
                              color: visual.pillColor,
                            },
                          ]}
                        >
                          {tx.category}
                        </Text>
                      </TouchableOpacity>
    
                      <View
                        style={[
                          styles.methodPill,
                          {
                            backgroundColor: theme.surfaceAlt,
                          },
                        ]}
                      >
                        <Text
                          style={[styles.methodPillText, { color: theme.subtle }]}
                        >
                          {tx.paymentMethod}
                        </Text>
                      </View>
    
                      <View
                        style={[
                          styles.datePill,
                          {
                            backgroundColor: theme.surfaceAlt,
                            borderColor: theme.border,
                          },
                        ]}
                      >
                        <Text
                          style={[styles.ledgerDateText, { color: theme.subtle }]}
                        >
                          📅 {formatRecordDate(tx.date).label}
                        </Text>
                      </View>
                    </View>
    
                    {tx.notes ? (
                      <Text
                        style={[
                          styles.ledgerNotesText,
                          { color: theme.subtle },
                        ]}
                        numberOfLines={1}
                      >
                        {tx.notes}
                      </Text>
                    ) : null}
                  </View>
    
                  {/* Right: Amount & Compact Micro Actions */}
                  <View style={styles.ledgerRightBlock}>
                    <Text
                      style={[
                        styles.ledgerAmountText,
                        {
                          color: tx.type === 'transfer' ? theme.primary : visual.amountColor,
                        },
                      ]}
                    >
                      {isIncome ? '+' : tx.type === 'transfer' ? '⇄ ' : '-'}
                      {money(tx.amount, state.currency)}
                    </Text>
    
                    <View style={styles.ledgerMicroActionsRow}>
                      <TouchableOpacity
                        onPress={() => {
                          if (editTransaction) {
                            editTransaction(tx);
                          } else {
                            onOpenTab?.('hisab');
                          }
                        }}
                        hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                        style={[
                          styles.ledgerMicroActionBtn,
                          {
                            backgroundColor: theme.primarySoft,
                            borderColor: theme.primarySoft,
                          },
                        ]}
                        activeOpacity={0.6}
                      >
                        <AppIcon
                          name="edit"
                          size={11}
                          color={theme.primary}
                        />
                        <Text
                          style={[
                            styles.ledgerMicroActionText,
                            { color: theme.primary },
                          ]}
                        >
                          Edit
                        </Text>
                      </TouchableOpacity>
    
                      <TouchableOpacity
                        onPress={() => {
                          Alert.alert(
                            'Delete Transaction',
                            `Are you sure you want to delete "${tx.title}"?`,
                            [
                              { text: 'Cancel', style: 'cancel' },
                              {
                                text: 'Delete',
                                style: 'destructive',
                                onPress: () => removeTransaction(tx.id),
                              },
                            ]
                          );
                        }}
                        hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                        style={[
                          styles.ledgerMicroActionBtn,
                          {
                            backgroundColor: theme.dangerSoft,
                            borderColor: theme.dangerSoft,
                          },
                        ]}
                        activeOpacity={0.6}
                      >
                        <AppIcon name="trash" size={11} color={theme.danger} />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}
