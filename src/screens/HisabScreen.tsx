import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { TouchableOpacity } from '../components/Touchable';
import { KeyboardAvoidingView } from '../components/KeyboardAvoidingView';
import { AppIcon } from '../components/AppIcon';
import { Button, DatePickerField, Field, money, SelectField } from '../components/UI';
import { useAppTheme } from '../theme/appTheme';
import { HisabState, Transaction, TxType } from '../types';
import { useHisabAction } from '../navigation/HisabAppContext';
import { MonthSwitcher } from '../components/MonthSwitcher';
import { formatRecordDate, localDateISO, localMonthISO } from '../utils/date';
import { useSheetBottomPadding } from '../components/useSheetBottomPadding';
import { cmpStr } from '../utils/fastFormat';

function getCategoryVisual(category: string, type: string, isDark: boolean) {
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
const isEmiTx = (t: Transaction) => t.type === 'emi' || t.category?.trim().toLowerCase() === 'emi';

const TransactionRowCard = React.memo(function TransactionRowCard({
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

export const HisabScreen = React.memo(function HisabScreen({
  state,
  txs,
  quickText,
  setQuickText,
  form,
  setForm,
  manual,
  setManual,
  categories,
  paymentMethods,
  isRecording,
  isTranscribing = false,
  saveSmartEntry,
  startRecording,
  stopRecording,
  saveManual,
  editTransaction,
  cancelManualEdit,
  removeTransaction,
  parseHisab,
  currentMonth,
  shiftMonth,
  setMonth,
  categoryFilter = 'all',
  dateFilter = '',
  typeFilter = 'all',
  filterTrigger = 0,
  onSelectCategory,
}: {
  state: HisabState;
  txs: Transaction[];
  currentMonth?: string;
  shiftMonth?: (delta: number) => void;
  setMonth?: (monthYear: string) => void;
  quickText: string;
  setQuickText: (text: string) => void;
  form: any;
  setForm: (form: any) => void;
  manual: any;
  setManual: (manual: any) => void;
  categories: string[];
  paymentMethods: string[];
  isRecording: boolean;
  isTranscribing?: boolean;
  saveSmartEntry: (text?: string) => void;
  startRecording: () => void;
  stopRecording: () => void;
  saveManual: () => boolean | void;
  editTransaction: (tx: Transaction) => void;
  cancelManualEdit: () => void;
  removeTransaction: (id: string) => void;
  parseHisab: (input: string) => any[];
  categoryFilter?: string;
  /** One day (YYYY-MM-DD) to show, from the dashboard's day-by-day chart. */
  dateFilter?: string;
  typeFilter?: string;
  filterTrigger?: number;
  onSelectCategory?: (category: string, type?: string) => void;
}) {
  const theme = useAppTheme();
  const sheetBottomPadding = useSheetBottomPadding();
  const setActiveModalOpen = useHisabAction('setActiveModalOpen');
  const setPhonePeModalOpen = useHisabAction('setPhonePeModalOpen');

  // Filters State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>(categoryFilter || 'all');
  const [selectedType, setSelectedType] = useState<string>(typeFilter || 'all');
  const [selectedPayment, setSelectedPayment] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [minAmount, setMinAmount] = useState<string>('');
  const [maxAmount, setMaxAmount] = useState<string>('');

  // Sync state whenever external filter props or filterTrigger changes
  useEffect(() => {
    if (categoryFilter !== undefined) {
      setSelectedCategory(categoryFilter || 'all');
    }
    if (typeFilter !== undefined) {
      setSelectedType(typeFilter || 'all');
    }
    if ((categoryFilter && categoryFilter !== 'all') || (typeFilter && typeFilter !== 'all') || dateFilter) {
      setSearchQuery('');
      setStartDate(dateFilter || '');
      setEndDate(dateFilter || '');
      setMinAmount('');
      setMaxAmount('');
    }
  }, [categoryFilter, typeFilter, dateFilter, filterTrigger]);

  // Main Filter Modal Visibility & Active Dropdown state within the modal
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<'category' | 'type' | 'payment' | null>(null);

  // Manual Entry Modal Visibility
  const [manualModalVisible, setManualModalVisible] = useState(false);

  useEffect(() => {
    setActiveModalOpen(filterModalVisible || manualModalVisible);
    return () => {
      setActiveModalOpen(false);
    };
  }, [filterModalVisible, manualModalVisible, setActiveModalOpen]);

  const handleSaveEntry = () => {
    const textToSave = quickText.trim();
    if (!textToSave) return;
    setQuickText('');
    saveSmartEntry(textToSave);
  };

  useEffect(() => {
    if (form?.editingTxId) {
      setManualModalVisible(true);
    }
  }, [form?.editingTxId]);

  const displayList = useMemo(() => {
    const baseList = (startDate || endDate || searchQuery) ? state.transactions : txs;
    const list = baseList || [];
    return [...list].sort((a, b) => {
      const dateA = a.date || '';
      const dateB = b.date || '';
      if (dateB !== dateA) return dateA < dateB ? 1 : -1;
      return cmpStr(String(b.id || ''), String(a.id || ''));
    });
  }, [txs, state.transactions, startDate, endDate, searchQuery]);
  // Everything except the type filter: the summary cards show this scope (so they follow the
  // chosen dates, search, category and amounts) and the type filter is applied on top for the list.
  const scopedTxs = useMemo(() => {
    let list = displayList;

    if (selectedCategory !== 'all') {
      const targetCat = selectedCategory.trim().toLowerCase();
      list = list.filter(t => (t.category || 'Others').trim().toLowerCase() === targetCat);
    }

    if (selectedPayment !== 'all') {
      list = list.filter(t => t.paymentMethod?.toLowerCase() === selectedPayment.toLowerCase());
    }

    // One date picked = just that day; both = the range between them.
    const from = startDate.trim() || endDate.trim();
    const to = endDate.trim() || startDate.trim();
    if (from) list = list.filter(t => (t.date || '') >= from);
    if (to) list = list.filter(t => (t.date || '') <= to);

    if (minAmount.trim() && !isNaN(Number(minAmount))) {
      const minVal = Number(minAmount);
      list = list.filter(t => (Number(t.amount) || 0) >= minVal);
    }

    if (maxAmount.trim() && !isNaN(Number(maxAmount))) {
      const maxVal = Number(maxAmount);
      list = list.filter(t => (Number(t.amount) || 0) <= maxVal);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        t =>
          t.title?.toLowerCase().includes(q) ||
          t.category?.toLowerCase().includes(q) ||
          t.paymentMethod?.toLowerCase().includes(q) ||
          t.notes?.toLowerCase().includes(q) ||
          t.amount?.toString().includes(q) ||
          t.date?.toLowerCase().includes(q)
      );
    }

    return list;
  }, [displayList, selectedCategory, selectedPayment, startDate, endDate, minAmount, maxAmount, searchQuery]);

  // Summary cards. Each entry lands in exactly one bucket, so nothing is counted twice:
  // EMIs (type or category EMI) are not also expenses, and investments are neither.
  const stats = useMemo(() => {
    let monthlyExpenses = 0;
    let extraIncome = 0;
    let emiLoanOutflows = 0;
    let expenseCount = 0;
    let incomeCount = 0;
    let emiCount = 0;

    scopedTxs.forEach(t => {
      const amt = Number(t.amount) || 0;
      if (t.type === 'income') {
        extraIncome += amt;
        incomeCount += 1;
      } else if (isEmiTx(t)) {
        emiLoanOutflows += amt;
        emiCount += 1;
      } else if (t.type === 'expense') {
        monthlyExpenses += amt;
        expenseCount += 1;
      }
    });

    return {
      monthlyExpenses,
      extraIncome,
      emiLoanOutflows,
      expenseCount,
      incomeCount,
      emiCount,
      totalCount: scopedTxs.length,
    };
  }, [scopedTxs]);

  const filteredTxs = useMemo(() => {
    if (selectedType === 'expense') return scopedTxs.filter(t => t.type === 'expense' && !isEmiTx(t));
    if (selectedType === 'income') return scopedTxs.filter(t => t.type === 'income');
    if (selectedType === 'emi') return scopedTxs.filter(isEmiTx);
    if (selectedType === 'investment') return scopedTxs.filter(t => t.type === 'investment');
    return scopedTxs;
  }, [scopedTxs, selectedType]);

  // Windowed rendering with instant 30-item chunking for 0ms render latency
  // The first rows draw with the page; the rest follow a frame later, so opening Hisab is quick.
  const [displayLimit, setDisplayLimit] = useState(6);
  useEffect(() => {
    // 8 more rows per frame up to 30, so no single frame does much work.
    if (displayLimit >= 30) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const frame = requestAnimationFrame(() => {
      timer = setTimeout(() => setDisplayLimit(limit => (limit < 30 ? Math.min(30, limit + 8) : limit)), 0);
    });
    return () => {
      cancelAnimationFrame(frame);
      if (timer) clearTimeout(timer);
    };
  }, [displayLimit]);

  // A new filter or search starts from the top 30 again (not on first open, which draws step by step).
  const filtersSeen = React.useRef(false);
  useEffect(() => {
    if (!filtersSeen.current) {
      filtersSeen.current = true;
      return;
    }
    setDisplayLimit(30);
  }, [selectedCategory, selectedType, selectedPayment, startDate, endDate, minAmount, maxAmount, searchQuery]);

  const displayedTxs = useMemo(() => {
    return filteredTxs.slice(0, displayLimit);
  }, [filteredTxs, displayLimit]);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (selectedCategory !== 'all') count++;
    if (selectedType !== 'all') count++;
    if (selectedPayment !== 'all') count++;
    if (startDate.trim() !== '') count++;
    if (endDate.trim() !== '') count++;
    if (minAmount.trim() !== '') count++;
    if (maxAmount.trim() !== '') count++;
    return count;
  }, [selectedCategory, selectedType, selectedPayment, startDate, endDate, minAmount, maxAmount]);

  const hasActiveFilters = activeFiltersCount > 0 || searchQuery.trim() !== '';

  const clearAllFilters = () => {
    setSearchQuery('');
    setSelectedCategory('all');
    setSelectedType('all');
    setSelectedPayment('all');
    setStartDate('');
    setEndDate('');
    setMinAmount('');
    setMaxAmount('');
    setOpenDropdown(null);
    onSelectCategory?.('all', 'all');
  };

  const handleOpenNewEntry = () => {
    setForm({ ...form, editingTxId: null });
    setManual({
      title: '',
      amount: '',
      date: localDateISO(),
      category: categories[0] || 'Food',
      paymentMethod: paymentMethods[0] || 'UPI',
      notes: '',
      type: 'expense',
      cardId: '',
      emiBought: false,
      emiMonths: '',
    });
    setManualModalVisible(true);
  };

  const handleEditEntry = useCallback((tx: Transaction) => {
    editTransaction(tx);
    setManualModalVisible(true);
  }, [editTransaction]);

  const handleDeleteEntry = useCallback((tx: Transaction) => {
    Alert.alert(
      'Delete Transaction',
      `Delete "${tx.title}" (${money(tx.amount, state.currency)})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => removeTransaction(tx.id),
        },
      ]
    );
  }, [state.currency, removeTransaction]);

  const currentMonthYear = currentMonth || localMonthISO();
  return (
    <View style={styles.container}>
      {/* 1. AI SMART QUICK ENTRY CARD - DEDICATED FULL-WIDTH PROPER INPUT */}
      <View
        style={[
          styles.smartEntryCard,
          {
            backgroundColor: theme.surface,
            borderColor: theme.accentSoft,
          },
        ]}
      >
        <View style={styles.smartCardHeader}>
          <View style={styles.smartHeaderLeft}>
            <Text style={styles.sparkleIcon}>✨</Text>
            <Text style={[styles.smartTitleText, { color: theme.primary }]}>
              AI Smart Quick Entry
            </Text>
          </View>
          <Text style={[styles.smartSubText, { color: theme.subtle }]}>
            Auto-detects Amount, Category & Method
          </Text>
        </View>

        {/* Dedicated Full-Width Input Box with Embedded Mic */}
        <View
          style={[
            styles.smartInputWrapper,
            {
              backgroundColor: theme.surface,
              borderColor: isRecording ? theme.danger : theme.borderSoft || theme.border,
            },
          ]}
        >
          <TextInput
            style={[styles.smartTextInput, { color: theme.text }]}
            placeholder="Type e.g. 'Paid 350 for groceries', '80 fish'..."
            placeholderTextColor={theme.subtle}
            value={quickText}
            onChangeText={setQuickText}
            onSubmitEditing={handleSaveEntry}
            returnKeyType="done"
          />

          <TouchableOpacity
            onPress={isRecording ? stopRecording : startRecording}
            disabled={isTranscribing}
            style={[
              styles.smartMicBtn,
              {
                backgroundColor: isRecording ? theme.danger :theme.primarySoft,
              },
            ]}
            activeOpacity={0.7}
          >
            {isTranscribing ? (
              <ActivityIndicator size="small" color={theme.primary} />
            ) : (
              <AppIcon
                name="voice"
                size={15}
                color={isRecording ? '#ffffff' : theme.primary}
              />
            )}
          </TouchableOpacity>
        </View>

        {/* Action Row: Quick Hint Suggestions + Save Entry Action */}
        <View style={styles.smartActionRow}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.smartSuggestionsScroll}
            contentContainerStyle={styles.smartSuggestionsContent}
            keyboardShouldPersistTaps="always"
          >
            {[
              { text: 'Paid 350 for groceries', label: '🥦 350 groceries' },
              { text: '80 fish', label: '🐟 80 fish' },
              { text: '20 tea', label: '☕ 20 tea' },
              { text: '500 fuel', label: '⛽ 500 fuel' },
            ].map(item => (
              <TouchableOpacity
                key={item.label}
                onPress={() => setQuickText(item.text)}
                style={[
                  styles.smartSuggestionChip,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                  },
                ]}
                activeOpacity={0.7}
              >
                <Text style={[styles.smartSuggestionChipText, { color: theme.subtle }]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <TouchableOpacity
            onPress={handleSaveEntry}
            style={[
              styles.saveEntryBtn,
              {
                backgroundColor: quickText.trim().length > 0 ? theme.primary : theme.primary,
              },
            ]}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            activeOpacity={0.8}
            disabled={quickText.trim().length === 0}
          >
            <Text style={styles.saveEntryBtnSparkle}>✨</Text>
            <Text style={styles.saveEntryBtnText}>Save Entry</Text>
          </TouchableOpacity>
        </View>
      </View>

      {shiftMonth && setMonth ? (
        <MonthSwitcher month={currentMonthYear} onShift={shiftMonth} onSelect={setMonth} />
      ) : null}
      {/* 2. TOP 3 KPI SUMMARY CARDS - CLEAN VERTICAL STACK & NO OVERLAP */}
      <View style={styles.kpiCardsRow}>
        {/* TOTAL MONTHLY EXPENSES */}
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => setSelectedType(selectedType === 'expense' ? 'all' : 'expense')}
          style={[
            styles.kpiCard,
            {
              backgroundColor: theme.surface,
              borderColor: selectedType === 'expense' ? theme.danger : (theme.borderSoft || theme.border),
              borderWidth: selectedType === 'expense' ? 1.5 : 1,
            },
          ]}
        >
          <View
            style={[
              styles.kpiIconBox,
              {
                backgroundColor: theme.dangerSoft,
                borderColor: theme.dangerSoft,
              },
            ]}
          >
            <Text style={styles.kpiIconEmoji}>📋</Text>
          </View>
          <Text style={[styles.kpiTitle, { color: theme.subtle }]} numberOfLines={1}>
            Expenses
          </Text>
          <Text style={[styles.kpiAmountRed, { color: theme.danger }]} numberOfLines={1}>
            {money(stats.monthlyExpenses, state.currency)}
          </Text>
          <Text style={[styles.kpiSubText, { color: theme.subtle }]} numberOfLines={1}>
            {stats.expenseCount} records
          </Text>
        </TouchableOpacity>

        {/* TOTAL EXTRA INCOME */}
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => setSelectedType(selectedType === 'income' ? 'all' : 'income')}
          style={[
            styles.kpiCard,
            {
              backgroundColor: theme.surface,
              borderColor: selectedType === 'income' ? theme.success : (theme.borderSoft || theme.border),
              borderWidth: selectedType === 'income' ? 1.5 : 1,
            },
          ]}
        >
          <View
            style={[
              styles.kpiIconBox,
              {
                backgroundColor: theme.successSoft,
                borderColor: theme.successSoft,
              },
            ]}
          >
            <Text style={styles.kpiIconEmoji}>📈</Text>
          </View>
          <Text style={[styles.kpiTitle, { color: theme.subtle }]} numberOfLines={1}>
            Extra Income
          </Text>
          <Text style={[styles.kpiAmountGreen, { color: theme.success }]} numberOfLines={1}>
            {money(stats.extraIncome, state.currency)}
          </Text>
          <Text style={[styles.kpiSubText, { color: theme.subtle }]} numberOfLines={1}>
            {stats.incomeCount} records
          </Text>
        </TouchableOpacity>

        {/* EMI & LOAN OUTFLOWS */}
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => setSelectedType(selectedType === 'emi' ? 'all' : 'emi')}
          style={[
            styles.kpiCard,
            {
              backgroundColor: theme.surface,
              borderColor: selectedType === 'emi' ? theme.warning : (theme.borderSoft || theme.border),
              borderWidth: selectedType === 'emi' ? 1.5 : 1,
            },
          ]}
        >
          <View
            style={[
              styles.kpiIconBox,
              {
                backgroundColor: theme.warningSoft,
                borderColor: theme.warningSoft,
              },
            ]}
          >
            <Text style={styles.kpiIconEmoji}>💳</Text>
          </View>
          <Text style={[styles.kpiTitle, { color: theme.subtle }]} numberOfLines={1}>
            EMI & Loans
          </Text>
          <Text style={[styles.kpiAmountAmber, { color: theme.warning }]} numberOfLines={1}>
            {money(stats.emiLoanOutflows, state.currency)}
          </Text>
          <Text style={[styles.kpiSubText, { color: theme.subtle }]} numberOfLines={1}>
            {stats.emiCount} records
          </Text>
        </TouchableOpacity>
      </View>
      {/* 3. SECTION HEADER & SEARCH + MODAL FILTER TRIGGER (CLEAN & CONCISE) */}
      <View
        style={[
          styles.ledgerControlCard,
          {
            backgroundColor: theme.surface,
            borderColor: theme.borderSoft || theme.border,
          },
        ]}
      >
        {/* Concise Header Row */}
        <View style={styles.sectionHeaderRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.sectionHeading, { color: theme.text }]}>
              All Transactions
            </Text>
            <Text style={[styles.sectionSubHeading, { color: theme.subtle }]}>
              Showing {displayedTxs.length} of {filteredTxs.length} records •{' '}
              {startDate || endDate
                ? startDate && endDate && startDate !== endDate
                  ? `${formatRecordDate(startDate).label} – ${formatRecordDate(endDate).label}`
                  : formatRecordDate(startDate || endDate).label
                : currentMonthYear}
            </Text>
          </View>

          <TouchableOpacity
            onPress={handleOpenNewEntry}
            style={[styles.addNewEntryBtn, { backgroundColor: theme.primary }]}
            activeOpacity={0.8}
          >
            <Text style={styles.addNewEntryBtnText}>+ Add Entry</Text>
          </TouchableOpacity>
        </View>

        {/* SEARCH BAR ROW + FILTER MODAL TRIGGER BUTTON */}
        <View style={styles.searchAndFilterRow}>
          {/* Search Input Box */}
          <View
            style={[
              styles.searchBarBox,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <AppIcon name="search" size={14} color={theme.subtle} />
            <TextInput
              style={[styles.searchInputText, { color: theme.text }]}
              placeholder="Search by title, notes, amount..."
              placeholderTextColor={theme.subtle}
              value={searchQuery}
              onChangeText={setSearchQuery}
              returnKeyType="search"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')} style={{ padding: 4 }}>
                <AppIcon name="close" size={12} color={theme.subtle} />
              </TouchableOpacity>
            )}
          </View>

          {/* Filter Modal Trigger Icon Button */}
          <TouchableOpacity
            onPress={() => {
              setOpenDropdown(null);
              setFilterModalVisible(true);
            }}
            style={[
              styles.filterModalTriggerBtn,
              activeFiltersCount > 0
                ? {
                    backgroundColor: theme.primary,
                    borderColor: theme.primary,
                  }
                : {
                    backgroundColor: theme.surfaceAlt,
                    borderColor: theme.border,
                  },
            ]}
            activeOpacity={0.7}
          >
            <AppIcon
              name="filter"
              size={15}
              color={activeFiltersCount > 0 ? '#ffffff' : theme.text}
            />
            {activeFiltersCount > 0 && (
              <View style={[styles.activeFilterCountBadge, { backgroundColor: theme.danger }]}>
                <Text style={styles.activeFilterCountBadgeText}>{activeFiltersCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* Active Filter Chips / Pills (Dismissible) */}
        {hasActiveFilters && (
          <View style={styles.activeFiltersPillsContainer}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.activeFiltersPillsScroll}
              keyboardShouldPersistTaps="always"
            >
              {selectedType !== 'all' && (
                <TouchableOpacity
                  onPress={() => {
                    setSelectedType('all');
                    onSelectCategory?.(selectedCategory, 'all');
                  }}
                  style={[styles.filterChipPill, { backgroundColor: theme.primarySoft }]}
                >
                  <Text style={[styles.filterChipPillText, { color: theme.primary }]}>
                    Type: {selectedType.toUpperCase()} ✕
                  </Text>
                </TouchableOpacity>
              )}

              {selectedCategory !== 'all' && (
                <TouchableOpacity
                  onPress={() => {
                    setSelectedCategory('all');
                    onSelectCategory?.('all');
                  }}
                  style={[styles.filterChipPill, { backgroundColor: theme.accentSoft }]}
                >
                  <Text style={[styles.filterChipPillText, { color: theme.accent }]}>
                    Category: {selectedCategory} ✕
                  </Text>
                </TouchableOpacity>
              )}

              {selectedPayment !== 'all' && (
                <TouchableOpacity
                  onPress={() => setSelectedPayment('all')}
                  style={[styles.filterChipPill, { backgroundColor: theme.successSoft }]}
                >
                  <Text style={[styles.filterChipPillText, { color: theme.success }]}>
                    Payment: {selectedPayment} ✕
                  </Text>
                </TouchableOpacity>
              )}

              {(startDate !== '' || endDate !== '') && (
                <TouchableOpacity
                  onPress={() => {
                    setStartDate('');
                    setEndDate('');
                  }}
                  style={[styles.filterChipPill, { backgroundColor: theme.primarySoft }]}
                >
                  <Text style={[styles.filterChipPillText, { color: theme.primary }]}>
                    Date: {startDate && endDate && startDate !== endDate ? `${startDate} → ${endDate}` : startDate || endDate} ✕
                  </Text>
                </TouchableOpacity>
              )}

              {(minAmount !== '' || maxAmount !== '') && (
                <TouchableOpacity
                  onPress={() => {
                    setMinAmount('');
                    setMaxAmount('');
                  }}
                  style={[styles.filterChipPill, { backgroundColor: theme.primarySoft }]}
                >
                  <Text style={[styles.filterChipPillText, { color: theme.primary }]}>
                    Amount: ₹{minAmount || '0'} - ₹{maxAmount || '∞'} ✕
                  </Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity onPress={clearAllFilters} style={styles.clearAllFiltersBtn}>
                <Text style={[styles.clearAllFiltersBtnText, { color: theme.danger }]}>Reset All</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        )}
      </View>
      {/* 4. TRANSACTION ITEMS (PAGINATED 10 AT A TIME WITH LOAD MORE) */}
      <View style={styles.transactionsListContainer}>
        {displayedTxs.length > 0 ? (
          <>
            {displayedTxs.map((tx, idx) => (
              <TransactionRowCard
                key={tx.id || idx}
                tx={tx}
                currency={state.currency}
                theme={theme}
                onEdit={handleEditEntry}
                onDelete={handleDeleteEntry}
              />
            ))}

            {/* Load More Button when records exceed window */}
            {filteredTxs.length > displayedTxs.length && (
              <TouchableOpacity
                onPress={() => setDisplayLimit((prev) => prev + 30)}
                style={[
                  styles.loadMoreBtn,
                  {
                    backgroundColor: theme.surfaceAlt,
                    borderColor: theme.border,
                  },
                ]}
                activeOpacity={0.7}
              >
                <Text style={[styles.loadMoreBtnText, { color: theme.primary }]}>
                  Load More ({filteredTxs.length - displayedTxs.length} remaining) ↓
                </Text>
              </TouchableOpacity>
            )}

            {/* Clean List Ending when all records loaded */}
            {displayedTxs.length >= filteredTxs.length && filteredTxs.length > 0 ? (
              <View style={styles.listEndContainer}>
                <View style={[styles.listEndDivider, { backgroundColor: theme.surfaceAlt }]} />
                <View
                  style={[
                    styles.listEndBadge,
                    {
                      backgroundColor: theme.surface,
                      borderColor: theme.border,
                    },
                  ]}
                >
                  <AppIcon name="check" size={12} color={theme.success} />
                  <Text style={[styles.listEndText, { color: theme.subtle }]}>
                    {filteredTxs.length === 1 ? "1 record" : `${filteredTxs.length} records`} · end of list
                  </Text>
                </View>
                <View style={[styles.listEndDivider, { backgroundColor: theme.surfaceAlt }]} />
              </View>
            ) : null}
          </>
        ) : (
          /* Empty State */
          <View
            style={[
              styles.emptyCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.borderSoft || theme.border,
              },
            ]}
          >
            <Text style={{ fontSize: 32 }}>📋</Text>
            <Text style={[styles.emptyTitle, { color: theme.text }]}>
              No Transactions Found
            </Text>
            <Text style={[styles.emptySub, { color: theme.subtle }]}>
              {hasActiveFilters
                ? 'No transactions match the selected filters or search query.'
                : 'No transaction records found.'}
            </Text>
            {hasActiveFilters ? (
              <TouchableOpacity
                onPress={clearAllFilters}
                style={[styles.addNewEntryBtn, { backgroundColor: theme.primary }]}
                activeOpacity={0.8}
              >
                <Text style={styles.addNewEntryBtnText}>Reset All Filters</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={handleOpenNewEntry}
                style={[styles.addNewEntryBtn, { backgroundColor: theme.primary }]}
                activeOpacity={0.8}
              >
                <Text style={styles.addNewEntryBtnText}>+ Add Entry</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
      {/* 5. ALL-IN-ONE FILTER MODAL SHEET WITH CLEAN DROPDOWNS */}
      <Modal
        visible={filterModalVisible}
        animationType="slide"
        transparent
        statusBarTranslucent navigationBarTranslucent
        onRequestClose={() => setFilterModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior="padding"
          style={styles.modalBackdrop}
        >
          <Pressable
            style={styles.modalBackdropPressable}
            onPress={() => {
              setOpenDropdown(null);
              setFilterModalVisible(false);
            }}
          />
          <View
            style={[
              styles.filterSheetContainer,
              {
                paddingBottom: sheetBottomPadding, backgroundColor: theme.surface,
                borderColor: theme.borderSoft || theme.border,
              },
            ]}
          >
            {/* Sheet Handle */}
            <View style={styles.modalHandleBar} />

            {/* Header */}
            <View style={styles.filterModalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={[styles.filterIconCircle, { backgroundColor: theme.primarySoft }]}>
                  <AppIcon name="filter" size={14} color={theme.primary} />
                </View>
                <View>
                  <Text style={[styles.filterModalTitle, { color: theme.text }]}>
                    Filter Transactions
                  </Text>
                  <Text style={[styles.filterModalSubtitle, { color: theme.subtle }]}>
                    Refine your hisab records with custom filters
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                onPress={() => setFilterModalVisible(false)}
                style={[styles.modalCloseBtn, { backgroundColor: theme.surfaceAlt }]}
              >
                <AppIcon name="close" size={14} color={theme.text} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              style={{ flexShrink: 1 }}
              contentContainerStyle={{ gap: 14, paddingBottom: 28 }}
              keyboardShouldPersistTaps="always"
            >
              {/* Dropdown 1: Transaction Type */}
              <View style={styles.modalFilterSection}>
                <Text style={[styles.filterSectionTitle, { color: theme.text }]}>
                  Transaction Type
                </Text>
                <TouchableOpacity
                  onPress={() => setOpenDropdown(openDropdown === 'type' ? null : 'type')}
                  style={[
                    styles.dropdownSelectBox,
                    {
                      backgroundColor: theme.surface,
                      borderColor: openDropdown === 'type' ? theme.primary :theme.border,
                    },
                  ]}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.dropdownSelectedText, { color: theme.text }]}>
                    {selectedType === 'all'
                      ? 'All Types'
                      : selectedType === 'expense'
                      ? 'Expenses'
                      : selectedType === 'income'
                      ? 'Income'
                      : 'EMI & Bills'}
                  </Text>
                  <AppIcon
                    name={openDropdown === 'type' ? 'chevron-up' : 'chevron-down'}
                    size={14}
                    color={theme.subtle}
                  />
                </TouchableOpacity>

                {openDropdown === 'type' && (
                  <View
                    style={[
                      styles.dropdownExpandedList,
                      {
                        backgroundColor: theme.surface,
                        borderColor: theme.border,
                      },
                    ]}
                  >
                    {[
                      { key: 'all', label: 'All Types' },
                      { key: 'expense', label: 'Expenses' },
                      { key: 'income', label: 'Income' },
                      { key: 'emi', label: 'EMI & Bills' },
                    ].map(t => {
                      const active = selectedType === t.key;
                      return (
                        <TouchableOpacity
                          key={t.key}
                          onPress={() => {
                            setSelectedType(t.key);
                            setOpenDropdown(null);
                          }}
                          style={[
                            styles.dropdownItemRow,
                            active && { backgroundColor: theme.primarySoft },
                          ]}
                        >
                          <Text
                            style={[
                              styles.dropdownItemText,
                              { color: active ? theme.primary : theme.text, fontWeight: active ? '800' : '500' },
                            ]}
                          >
                            {t.label}
                          </Text>
                          {active && <AppIcon name="check" size={14} color={theme.primary} />}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </View>

              {/* Dropdown 2: Category */}
              <View style={styles.modalFilterSection}>
                <Text style={[styles.filterSectionTitle, { color: theme.text }]}>
                  Category
                </Text>
                <TouchableOpacity
                  onPress={() => setOpenDropdown(openDropdown === 'category' ? null : 'category')}
                  style={[
                    styles.dropdownSelectBox,
                    {
                      backgroundColor: theme.surface,
                      borderColor: openDropdown === 'category' ? theme.accent :theme.border,
                    },
                  ]}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.dropdownSelectedText, { color: theme.text }]}>
                    {selectedCategory === 'all' ? 'All Categories' : selectedCategory}
                  </Text>
                  <AppIcon
                    name={openDropdown === 'category' ? 'chevron-up' : 'chevron-down'}
                    size={14}
                    color={theme.subtle}
                  />
                </TouchableOpacity>

                {openDropdown === 'category' && (
                  <View
                    style={[
                      styles.dropdownExpandedList,
                      {
                        backgroundColor: theme.surface,
                        borderColor: theme.border,
                      },
                    ]}
                  >
                    <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="always" style={{ maxHeight: 200 }} showsVerticalScrollIndicator={false}>
                      {['all', ...categories].map(c => {
                        const isAll = c === 'all';
                        const active = isAll ? selectedCategory === 'all' : selectedCategory.toLowerCase() === c.toLowerCase();
                        const visual = isAll ? null : getCategoryVisual(c, 'expense', !!theme.dark);

                        return (
                          <TouchableOpacity
                            key={c}
                            onPress={() => {
                              const nextCat = isAll ? 'all' : c;
                              setSelectedCategory(nextCat);
                              onSelectCategory?.(nextCat);
                              setOpenDropdown(null);
                            }}
                            style={[
                              styles.dropdownItemRow,
                              active && { backgroundColor: theme.accentSoft },
                            ]}
                          >
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                              {visual ? <Text style={{ fontSize: 13 }}>{visual.emoji}</Text> : null}
                              <Text
                                style={[
                                  styles.dropdownItemText,
                                  { color: active ? theme.accent : theme.text, fontWeight: active ? '800' : '500' },
                                ]}
                              >
                                {isAll ? 'All Categories' : c}
                              </Text>
                            </View>
                            {active && <AppIcon name="check" size={14} color={theme.accent} />}
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>
                )}
              </View>

              {/* Dropdown 3: Payment Method */}
              <View style={styles.modalFilterSection}>
                <Text style={[styles.filterSectionTitle, { color: theme.text }]}>
                  Payment Method
                </Text>
                <TouchableOpacity
                  onPress={() => setOpenDropdown(openDropdown === 'payment' ? null : 'payment')}
                  style={[
                    styles.dropdownSelectBox,
                    {
                      backgroundColor: theme.surface,
                      borderColor: openDropdown === 'payment' ? theme.success :theme.border,
                    },
                  ]}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.dropdownSelectedText, { color: theme.text }]}>
                    {selectedPayment === 'all' ? 'All Payment Methods' : selectedPayment}
                  </Text>
                  <AppIcon
                    name={openDropdown === 'payment' ? 'chevron-up' : 'chevron-down'}
                    size={14}
                    color={theme.subtle}
                  />
                </TouchableOpacity>

                {openDropdown === 'payment' && (
                  <View
                    style={[
                      styles.dropdownExpandedList,
                      {
                        backgroundColor: theme.surface,
                        borderColor: theme.border,
                      },
                    ]}
                  >
                    <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="always" style={{ maxHeight: 180 }} showsVerticalScrollIndicator={false}>
                      {['all', ...paymentMethods].map(p => {
                        const isAll = p === 'all';
                        const active = isAll ? selectedPayment === 'all' : selectedPayment.toLowerCase() === p.toLowerCase();

                        return (
                          <TouchableOpacity
                            key={p}
                            onPress={() => {
                              setSelectedPayment(isAll ? 'all' : p);
                              setOpenDropdown(null);
                            }}
                            style={[
                              styles.dropdownItemRow,
                              active && { backgroundColor: theme.successSoft },
                            ]}
                          >
                            <Text
                              style={[
                                styles.dropdownItemText,
                                { color: active ? theme.success : theme.text, fontWeight: active ? '800' : '500' },
                              ]}
                            >
                              {isAll ? 'All Payment Methods' : p}
                            </Text>
                            {active && <AppIcon name="check" size={14} color={theme.success} />}
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>
                )}
              </View>

              {/* Section 4: Date Range */}
              <View style={styles.modalFilterSection}>
                <Text style={[styles.filterSectionTitle, { color: theme.text }]}>
                  Date Range
                </Text>
                <View style={styles.modalInputsTwoCol}>
                  <View style={{ flex: 1 }}>
                    <DatePickerField label="From" value={startDate} placeholder="Any date" onChange={setStartDate} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <DatePickerField label="To" value={endDate} placeholder="Any date" onChange={setEndDate} />
                  </View>
                </View>
              </View>

              {/* Section 5: Amount Range */}
              <View style={styles.modalFilterSection}>
                <Text style={[styles.filterSectionTitle, { color: theme.text }]}>
                  Amount Range (₹)
                </Text>
                <View style={styles.modalInputsTwoCol}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.modalFieldSubLabel, { color: theme.subtle }]}>Minimum Amount</Text>
                    <View
                      style={[
                        styles.modalTextInputBox,
                        { backgroundColor: theme.surface, borderColor: theme.border },
                      ]}
                    >
                      <TextInput
                        style={[styles.modalTextInput, { color: theme.text }]}
                        placeholder="Min ₹"
                        placeholderTextColor={theme.subtle}
                        value={minAmount}
                        onChangeText={setMinAmount}
                        keyboardType="numeric"
                      />
                    </View>
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={[styles.modalFieldSubLabel, { color: theme.subtle }]}>Maximum Amount</Text>
                    <View
                      style={[
                        styles.modalTextInputBox,
                        { backgroundColor: theme.surface, borderColor: theme.border },
                      ]}
                    >
                      <TextInput
                        style={[styles.modalTextInput, { color: theme.text }]}
                        placeholder="Max ₹"
                        placeholderTextColor={theme.subtle}
                        value={maxAmount}
                        onChangeText={setMaxAmount}
                        keyboardType="numeric"
                      />
                    </View>
                  </View>
                </View>
              </View>
            </ScrollView>

            {/* Footer Buttons */}
            <View style={styles.filterModalFooter}>
              <TouchableOpacity
                onPress={clearAllFilters}
                style={[
                  styles.filterResetBtn,
                  {
                    backgroundColor: theme.surfaceAlt,
                    borderColor: theme.border,
                  },
                ]}
                activeOpacity={0.7}
              >
                <Text style={[styles.filterResetBtnText, { color: theme.text }]}>Reset All</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setFilterModalVisible(false)}
                style={[styles.filterApplyBtn, { backgroundColor: theme.primary }]}
                activeOpacity={0.8}
              >
                <Text style={styles.filterApplyBtnText}>
                  Apply Filters ({filteredTxs.length})
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
      {/* 6. MANUAL / EDIT TRANSACTION MODAL SHEET */}
      <Modal
        visible={manualModalVisible}
        animationType="slide"
        transparent
        statusBarTranslucent navigationBarTranslucent
        onRequestClose={() => {
          cancelManualEdit();
          setManualModalVisible(false);
        }}
      >
        <KeyboardAvoidingView
          behavior="padding"
          style={styles.modalBackdrop}
        >
          <Pressable
            style={styles.modalBackdropPressable}
            onPress={() => {
              cancelManualEdit();
              setManualModalVisible(false);
            }}
          />
          <View
            style={[
              styles.modalSheet,
              {
                paddingBottom: sheetBottomPadding, backgroundColor: theme.surface,
                borderColor: theme.borderSoft || theme.border,
              },
            ]}
          >
            <View style={styles.modalHandleBar} />

            <View style={styles.modalHeader}>
              <View>
                <Text style={[styles.modalTitle, { color: theme.text }]}>
                  {form.editingTxId ? 'Edit Entry' : 'New Daily Hisab Entry'}
                </Text>
                <Text style={[styles.modalSub, { color: theme.subtle }]}>
                  {form.editingTxId ? 'Modify record values & category' : 'Log custom transaction to ledger'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  cancelManualEdit();
                  setManualModalVisible(false);
                }}
                style={[styles.modalCloseBtn, { backgroundColor: theme.surfaceAlt }]}
              >
                <AppIcon name="close" size={14} color={theme.text} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              style={{ flexShrink: 1 }}
              contentContainerStyle={{ paddingBottom: 36 }}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
            >
              {/* Type Selector (Expense / Income / EMI) */}
              <View style={styles.typeSelectorRow}>
                {(['expense', 'income', 'emi'] as const).map(t => {
                  const active = (manual.type || 'expense') === t;
                  const label = t === 'expense' ? 'Expense' : t === 'income' ? 'Income' : 'EMI / Bill';
                  return (
                    <TouchableOpacity
                      key={t}
                      onPress={() => setManual({ ...manual, type: t })}
                      style={[
                        styles.typePillBtn,
                        active
                          ? t === 'income'
                            ? { backgroundColor: theme.success, borderColor: theme.success }
                            : t === 'emi'
                            ? { backgroundColor: theme.warning, borderColor: theme.warning }
                            : { backgroundColor: theme.danger, borderColor: theme.danger }
                          : {
                              backgroundColor: theme.surfaceAlt,
                              borderColor: theme.border,
                            },
                      ]}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          styles.typePillText,
                          { color: active ? '#ffffff' : theme.text, fontWeight: active ? '800' : '600' },
                        ]}
                      >
                        {label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {manual.type === 'emi' && !form.editingTxId ? (
                <View style={{ marginBottom: 12 }}>
                  <View style={styles.typeSelectorRow}>
                    {([
                      { bought: false, label: 'Monthly EMI paid' },
                      { bought: true, label: 'Bought on EMI' },
                    ] as const).map(opt => {
                      const active = !!manual.emiBought === opt.bought;
                      return (
                        <TouchableOpacity
                          key={opt.label}
                          onPress={() => setManual({ ...manual, emiBought: opt.bought })}
                          style={[
                            styles.typePillBtn,
                            active
                              ? { backgroundColor: theme.primary, borderColor: theme.primary }
                              : { backgroundColor: theme.surfaceAlt, borderColor: theme.border },
                          ]}
                          activeOpacity={0.8}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                        >
                          <Text style={[styles.typePillText, { color: active ? '#ffffff' : theme.text, fontWeight: active ? '800' : '600' }]}>
                            {opt.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <Text style={{ color: theme.subtle, fontSize: 12, lineHeight: 17 }}>
                    {manual.emiBought
                      ? 'Nothing is cut now. It is added to Loans & EMIs, and each monthly EMI is cut when you pay it.'
                      : 'This month\'s EMI left your bank: it is cut from your balance and lowers that loan.'}
                  </Text>
                </View>
              ) : null}

              <Field
                label="Title / Description"
                value={manual.title}
                onChangeText={(v: string) => setManual({ ...manual, title: v })}
                placeholder="e.g. Room Rent, Tea, Groceries"
                autoFocus
              />

              <Field
                label="Amount (₹)"
                value={manual.amount?.toString() || ''}
                onChangeText={(v: string) => setManual({ ...manual, amount: v })}
                placeholder="0.00"
                keyboardType="decimal-pad"
              />


              {/* Quick Add Amount Badges */}
              <View style={styles.quickAmountRow}>
                {[100, 200, 500, 1000, 2000, 5000].map(amt => (
                  <TouchableOpacity
                    key={amt}
                    onPress={() => {
                      const current = Number(manual.amount) || 0;
                      setManual({ ...manual, amount: (current + amt).toString() });
                    }}
                    style={[
                      styles.quickAmountChip,
                      {
                        backgroundColor: theme.primarySoft,
                        borderColor: theme.primarySoft,
                      },
                    ]}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.quickAmountChipText,
                        { color: theme.primary },
                      ]}
                    >
                      +₹{amt}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {manual.type === 'emi' && manual.emiBought && !form.editingTxId ? (
                <Field
                  label="Number of months (optional)"
                  value={manual.emiMonths || ''}
                  onChangeText={(v: string) => setManual({ ...manual, emiMonths: v.replace(/[^0-9]/g, '') })}
                  placeholder="e.g. 6, 12"
                  keyboardType="number-pad"
                />
              ) : null}

              <SelectField
                label="Category"
                value={manual.category || categories[0] || 'Food'}
                options={categories}
                onChange={(v: string) => setManual({ ...manual, category: v })}
              />

              <SelectField
                label="Payment Method"
                value={manual.paymentMethod || paymentMethods[0] || 'UPI'}
                options={paymentMethods}
                onChange={(v: string) => setManual({ ...manual, paymentMethod: v })}
              />
              {manual.paymentMethod === 'Credit Card' && manual.type !== 'income' && !(manual.type === 'emi' && manual.emiBought) ? (
                <Text style={{ color: theme.subtle, fontSize: 12, lineHeight: 17, marginTop: -4, marginBottom: 12 }}>
                  Added to the card's dues in Loans & EMIs, not cut from your balance. Name the bank (e.g. "IDFC") in the title or notes to pick the card.
                </Text>
              ) : null}

              <DatePickerField
                label="Transaction Date"
                value={manual.date}
                onChange={(v: string) => setManual({ ...manual, date: v })}
              />

              <Field
                label="Notes (Optional)"
                value={manual.notes || ''}
                onChangeText={(v: string) => setManual({ ...manual, notes: v })}
                placeholder="Add contextual details..."
              />

              <View style={{ height: 16 }} />

              <Button
                label={form.editingTxId ? 'Update Entry' : 'Save Hisab Entry'}
                onPress={() => {
                  const saved = saveManual();
                  if (saved !== false) {
                    setManualModalVisible(false);
                  }
                }}
              />

              <TouchableOpacity
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: '#5f259f',
                  borderRadius: 14,
                  paddingVertical: 13,
                  marginTop: 10,
                  gap: 8,
                }}
                onPress={() => {
                  setManualModalVisible(false);
                  setPhonePeModalOpen(true);
                }}
                activeOpacity={0.8}
              >
                <Text style={{ fontSize: 16 }}>🟣</Text>
                <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 14 }}>
                  Pay via PhonePe & Auto-Save
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    gap: 14,
    paddingBottom: 24,
  },

  /* 1. AI SMART QUICK ENTRY CARD */
  smartEntryCard: {
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    gap: 12,
    shadowColor: '#6366f1',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  smartCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 4,
  },
  smartHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sparkleIcon: {
    fontSize: 16,
  },
  smartTitleText: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  smartSubText: {
    fontSize: 12,
    fontWeight: '500',
  },
  smartInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 48,
    gap: 8,
  },
  smartTextInput: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    paddingVertical: 8,
  },
  smartMicBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smartActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  smartSuggestionsScroll: {
    flex: 1,
  },
  smartSuggestionsContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingRight: 4,
  },
  smartSuggestionChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  smartSuggestionChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  saveEntryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    gap: 5,
    shadowColor: '#6366f1',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  saveEntryBtnSparkle: {
    fontSize: 12,
  },
  saveEntryBtnText: {
    color: '#ffffff',
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: -0.1,
  },

  /* 2. TOP 3 KPI SUMMARY CARDS */
  kpiCardsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  kpiCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 10,
    gap: 4,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 2,
  },
  kpiIconBox: {
    width: 28,
    height: 28,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  kpiIconEmoji: {
    fontSize: 14,
  },
  kpiTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  kpiAmountRed: {
    fontSize: 15.5,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  kpiAmountGreen: {
    fontSize: 15.5,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  kpiAmountAmber: {
    fontSize: 15.5,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  kpiSubText: {
    fontSize: 10,
    fontWeight: '500',
    lineHeight: 12,
  },

  /* 3. SECTION HEADER & SEARCH + FILTER TRIGGER */
  ledgerControlCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 2,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  sectionSubHeading: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 2,
  },
  addNewEntryBtn: {
    backgroundColor: '#7c3aed',
    paddingHorizontal: 13,
    paddingVertical: 7.5,
    borderRadius: 12,
    shadowColor: '#7c3aed',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  addNewEntryBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
  searchAndFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchBarBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    height: 40,
    gap: 8,
  },
  searchInputText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
    paddingVertical: 0,
  },
  filterModalTriggerBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  activeFilterCountBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#ef4444',
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  activeFilterCountBadgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '900',
  },

  /* Active Filter Pills Bar */
  activeFiltersPillsContainer: {
    marginTop: -4,
  },
  activeFiltersPillsScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  filterChipPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  filterChipPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  clearAllFiltersBtn: {
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  clearAllFiltersBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#ef4444',
  },

  /* 4. TRANSACTION ITEMS (MATCHING DASHBOARD RECENT TRANSACTIONS STYLING) */
  transactionsListContainer: {
    gap: 10,
  },
  ledgerRowCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.02,
    shadowRadius: 4,
    elevation: 1,
  },
  ledgerRowMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  txAvatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txAvatarEmoji: {
    fontSize: 17,
  },
  ledgerTitleBlock: {
    flex: 1,
    gap: 3,
  },
  ledgerTitleText: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  ledgerMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  categoryPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  categoryPillText: {
    fontSize: 10.5,
    lineHeight: 14,
    fontWeight: '700',
    includeFontPadding: false,
  },
  methodPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  methodPillText: {
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '600',
    includeFontPadding: false,
  },
  ledgerDateText: {
    fontSize: 10.5,
    fontWeight: '500',
  },
  ledgerNotesText: {
    fontSize: 11,
    fontWeight: '500',
    fontStyle: 'italic',
    marginTop: 1,
  },
  ledgerRightBlock: {
    alignItems: 'flex-end',
    gap: 5,
  },
  ledgerAmountText: {
    fontSize: 14.5,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  ledgerMicroActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconOnlyMicroActionBtn: {
    width: 28,
    height: 28,
    borderRadius: 7,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* ONLY Load More Button */
  /* Centered Simple Load More Button */
  loadMoreContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
    marginBottom: 8,
  },
  loadMoreSimpleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 22,
    borderWidth: 1,
    shadowColor: '#6366f1',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 5,
    elevation: 2,
  },
  loadMoreSimpleBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
  datePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    flexShrink: 0,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  datePillText: {
    fontSize: 11,
    lineHeight: 14,
    includeFontPadding: false,
  },
  listEndContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
    marginBottom: 10,
    gap: 10,
    paddingHorizontal: 8,
  },
  listEndDivider: {
    flex: 1,
    height: 1,
  },
  listEndBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
  },
  listEndText: {
    fontSize: 11.5,
    fontWeight: '700',
  },

  /* Empty State */
  emptyCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 4,
  },
  emptySub: {
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 8,
  },

  /* 5. FILTER MODAL SHEET WITH DROPDOWNS */
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalBackdropPressable: {
    flex: 1,
  },
  filterSheetContainer: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
    gap: 12,
    maxHeight: '90%',
  },
  modalHandleBar: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#94a3b8',
    opacity: 0.4,
    alignSelf: 'center',
    marginBottom: 4,
  },
  filterModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.15)',
  },
  filterIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterModalTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  filterModalSubtitle: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
  },
  modalCloseBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalFilterSection: {
    gap: 6,
  },
  filterSectionTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  dropdownSelectBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
  },
  dropdownSelectedText: {
    fontSize: 13,
    fontWeight: '700',
  },
  dropdownExpandedList: {
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 4,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  dropdownItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.1)',
  },
  dropdownItemText: {
    fontSize: 13,
  },
  modalInputsTwoCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  modalFieldSubLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    marginBottom: 4,
  },
  modalTextInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    height: 38,
    gap: 6,
  },
  modalTextInput: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    paddingVertical: 0,
  },
  filterModalFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(148, 163, 184, 0.15)',
  },
  filterResetBtn: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterResetBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
  filterApplyBtn: {
    flex: 2,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#6366f1',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#6366f1',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 3,
  },
  filterApplyBtnText: {
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: -0.1,
  },

  /* 6. MANUAL ENTRY MODAL SHEET */
  modalSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
    gap: 12,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  modalSub: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 2,
  },
  typeSelectorRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  typePillBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typePillText: {
    fontSize: 12,
  },
  quickAmountRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginVertical: 4,
    marginBottom: 10,
  },
  quickAmountChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  quickAmountChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  loadMoreBtn: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 10,
  },
  loadMoreBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
