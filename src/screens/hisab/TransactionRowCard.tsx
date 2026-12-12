import React from 'react';
import { Text, View } from 'react-native';
import { TouchableOpacity } from '../../components/Touchable';
import { AppIcon } from '../../components/AppIcon';
import { money } from '../../components/UI';
import { Transaction } from '../../types';
import { formatRecordDate } from '../../utils/date';
import { styles } from '../HisabScreen.styles';

export function getCategoryVisual(category: string, type: string, isDark: boolean) {
  const isIncome =
    type === 'income' ||
    category?.toLowerCase() === 'income' ||
    category?.toLowerCase() === 'salary';

  // A credit card bill paid from the bank: money moved, not spent.
  if (type === 'transfer') {
    return {
      icon: 'exchange',
      emoji: '💳',
      bg: isDark ? '#16213A' : '#EEF2FF',
      color: isDark ? '#A5B4FC' : '#4F46E5',
      border: isDark ? '#312E81' : '#C7D2FE',
      pillBg: isDark ? '#1E1B4B' : '#E0E7FF',
      pillColor: isDark ? '#C7D2FE' : '#3730A3',
      amountColor: isDark ? '#A5B4FC' : '#4F46E5',
    };
  }

  if (isIncome) {
    return {
      icon: 'income',
      emoji: '💰',
      bg: isDark ? '#062d1f' : '#dcfce7',
      color: isDark ? '#34d399' : '#15803d',
      border: isDark ? '#047857' : '#bbf7d0',
      pillBg: isDark ? '#064e3b' : '#dcfce7',
      pillColor: isDark ? '#a7f3d0' : '#15803d',
      amountColor: isDark ? '#34d399' : '#16a34a',
    };
  }

  switch (category?.toLowerCase()) {
    case 'bills':
    case 'rent':
    case 'utilities':
    case 'emi':
      return {
        icon: 'bills',
        emoji: '⚡',
        bg: isDark ? '#2a0c04' : '#fff7ed',
        color: isDark ? '#fb923c' : '#ea580c',
        border: isDark ? '#7c2d12' : '#fed7aa',
        pillBg: isDark ? '#431407' : '#ffedd5',
        pillColor: isDark ? '#fdba74' : '#c2410c',
        amountColor: isDark ? '#fb7185' : '#e11d48',
      };
    case 'food':
    case 'dining':
    case 'grocery':
    case 'lunch':
    case 'tea':
      return {
        icon: 'food',
        emoji: '🍽',
        bg: isDark ? '#3b0716' : '#fff1f2',
        color: isDark ? '#fb7185' : '#e11d48',
        border: isDark ? '#881337' : '#fecdd3',
        pillBg: isDark ? '#4c0519' : '#ffe4e6',
        pillColor: isDark ? '#fda4af' : '#be123c',
        amountColor: isDark ? '#fb7185' : '#e11d48',
      };
    case 'transport':
    case 'fuel':
    case 'travel':
    case 'auto':
    case 'bus':
      return {
        icon: 'transport',
        emoji: '⛽',
        bg: isDark ? '#0c2233' : '#e0f2fe',
        color: isDark ? '#38bdf8' : '#0284c7',
        border: isDark ? '#0369a1' : '#bae6fd',
        pillBg: isDark ? '#082f49' : '#e0f2fe',
        pillColor: isDark ? '#7dd3fc' : '#0369a1',
        amountColor: isDark ? '#fb7185' : '#e11d48',
      };
    case 'shopping':
    case 'clothes':
    case 'mart':
      return {
        icon: 'shopping',
        emoji: '🛍',
        bg: isDark ? '#280d38' : '#fae8ff',
        color: isDark ? '#c084fc' : '#9333ea',
        border: isDark ? '#6b21a8' : '#f5d0fe',
        pillBg: isDark ? '#3b0764' : '#fdf4ff',
        pillColor: isDark ? '#e9d5ff' : '#9333ea',
        amountColor: isDark ? '#fb7185' : '#e11d48',
      };
    case 'health':
    case 'medical':
    case 'medicine':
      return {
        icon: 'health',
        emoji: '✚',
        bg: isDark ? '#250e38' : '#f3e8ff',
        color: isDark ? '#c084fc' : '#7e22ce',
        border: isDark ? '#581c87' : '#e9d5ff',
        pillBg: isDark ? '#3b0764' : '#f3e8ff',
        pillColor: isDark ? '#d8b4fe' : '#7e22ce',
        amountColor: isDark ? '#fb7185' : '#e11d48',
      };
    case 'invest':
    case 'stocks':
    case 'trading':
      return {
        icon: 'invest',
        emoji: '📈',
        bg: isDark ? '#110e38' : '#eef2ff',
        color: isDark ? '#818cf8' : '#4f46e5',
        border: isDark ? '#312e81' : '#c7d2fe',
        pillBg: isDark ? '#1e1b4b' : '#e0e7ff',
        pillColor: isDark ? '#a5b4fc' : '#3730a3',
        amountColor: isDark ? '#a5b4fc' : '#6366f1',
      };
    default:
      return {
        icon: 'general',
        emoji: '🏷',
        bg: isDark ? '#0f172a' : '#f8fafc',
        color: isDark ? '#94a3b8' : '#64748b',
        border: isDark ? '#334155' : '#e2e8f0',
        pillBg: isDark ? '#1e293b' : '#f1f5f9',
        pillColor: isDark ? '#cbd5e1' : '#475569',
        amountColor: isDark ? '#fb7185' : '#e11d48',
      };
  }
}

/** EMIs and loan repayments, whether saved with the EMI type or just the EMI category. */
export const isEmiTx = (t: Transaction) => t.type === 'emi' || t.category?.trim().toLowerCase() === 'emi';

export const TransactionRowCard = React.memo(function TransactionRowCard({
  tx,
  currency,
  theme,
  onEdit,
  onDelete,
}: {
  tx: Transaction;
  currency: string;
  theme: any;
  onEdit: (tx: Transaction) => void;
  onDelete: (tx: Transaction) => void;
}) {
  const visual = getCategoryVisual(tx.category, tx.type, !!theme.dark);
  const isIncome = tx.type === 'income';
  const dateInfo = formatRecordDate(tx.date);

  return (
    <View
      style={[
        styles.ledgerRowCard,
        {
          backgroundColor: theme.surface,
          borderColor: theme.borderSoft || theme.border,
        },
      ]}
    >
      <View style={styles.ledgerRowMain}>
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

        <View style={styles.ledgerTitleBlock}>
          <Text
            style={[styles.ledgerTitleText, { color: theme.text }]}
            numberOfLines={1}
          >
            {tx.title}
          </Text>

          <View style={styles.ledgerMetaRow}>
            <View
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
            </View>

            <View
              style={[
                styles.methodPill,
                {
                  backgroundColor: theme.surfaceAlt,
                },
              ]}
            >
              <Text style={[styles.methodPillText, { color: theme.subtle }]}>
                {tx.paymentMethod}
              </Text>
            </View>

            <View
              style={[
                styles.datePill,
                {
                  backgroundColor: dateInfo.isToday
                    ? theme.successSoft
                    : dateInfo.isYesterday
                    ? theme.primarySoft
                    : theme.surfaceAlt,
                  borderColor: dateInfo.isToday
                    ? theme.success
                    : dateInfo.isYesterday
                    ? theme.primarySoft
                    : theme.border,
                },
              ]}
            >
              <AppIcon
                name="planner"
                size={10}
                color={dateInfo.isToday ? theme.success : dateInfo.isYesterday ? theme.primary : theme.muted}
              />
              <Text
                numberOfLines={1}
                style={[
                  styles.datePillText,
                  {
                    color: dateInfo.isToday
                      ? theme.success
                      : dateInfo.isYesterday
                      ? theme.primary
                      : theme.muted,
                    fontWeight: dateInfo.isToday || dateInfo.isYesterday ? '800' : '600',
                  },
                ]}
              >
                {dateInfo.label}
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
              "{tx.notes}"
            </Text>
          ) : null}
        </View>

        <View style={styles.ledgerRightBlock}>
          <Text
            style={[
              styles.ledgerAmountText,
              {
                color: visual.amountColor,
              },
            ]}
          >
            {isIncome ? '+' : tx.type === 'transfer' ? '⇄ ' : '-'}
            {money(tx.amount, currency)}
          </Text>

          <View style={styles.ledgerMicroActionsRow}>
            <TouchableOpacity
              onPress={() => onEdit(tx)}
              style={[
                styles.iconOnlyMicroActionBtn,
                {
                  backgroundColor: theme.primarySoft,
                  borderColor: theme.primarySoft,
                },
              ]}
              hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
              activeOpacity={0.6}
            >
              <AppIcon
                name="edit"
                size={13}
                color={theme.primary}
              />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => onDelete(tx)}
              style={[
                styles.iconOnlyMicroActionBtn,
                {
                  backgroundColor: theme.dangerSoft,
                  borderColor: theme.dangerSoft,
                },
              ]}
              hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
              activeOpacity={0.6}
            >
              <AppIcon
                name="trash"
                size={13}
                color={theme.danger}
              />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
});
