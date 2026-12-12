import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, Text, TextInput, View } from 'react-native';
import { TouchableOpacity } from '../components/Touchable';
import { AppIcon } from '../components/AppIcon';
import { money } from '../components/UI';
import { useAppTheme } from '../theme/appTheme';
import { HisabState, Transaction } from '../types';
import { useHisabAction } from '../navigation/HisabAppContext';
import { MonthSwitcher } from '../components/MonthSwitcher';
import { formatRecordDate, localDateISO, localMonthISO } from '../utils/date';
import { useSheetBottomPadding } from '../components/useSheetBottomPadding';
import { cmpStr } from '../utils/fastFormat';
import { styles } from './HisabScreen.styles';
import { HisabEntryModal } from './hisab/HisabEntryModal';
import { HisabFilterModal } from './hisab/HisabFilterModal';
import { isEmiTx, TransactionRowCard } from './hisab/TransactionRowCard';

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
      <HisabFilterModal filterModalVisible={filterModalVisible} setFilterModalVisible={setFilterModalVisible} setOpenDropdown={setOpenDropdown} sheetBottomPadding={sheetBottomPadding} theme={theme} openDropdown={openDropdown} selectedType={selectedType} setSelectedType={setSelectedType} selectedCategory={selectedCategory} categories={categories} setSelectedCategory={setSelectedCategory} onSelectCategory={onSelectCategory} selectedPayment={selectedPayment} paymentMethods={paymentMethods} setSelectedPayment={setSelectedPayment} startDate={startDate} setStartDate={setStartDate} endDate={endDate} setEndDate={setEndDate} minAmount={minAmount} setMinAmount={setMinAmount} maxAmount={maxAmount} setMaxAmount={setMaxAmount} clearAllFilters={clearAllFilters} filteredTxs={filteredTxs} />
      {/* 6. MANUAL / EDIT TRANSACTION MODAL SHEET */}
      <HisabEntryModal manualModalVisible={manualModalVisible} cancelManualEdit={cancelManualEdit} setManualModalVisible={setManualModalVisible} sheetBottomPadding={sheetBottomPadding} theme={theme} form={form} manual={manual} setManual={setManual} categories={categories} paymentMethods={paymentMethods} saveManual={saveManual} setPhonePeModalOpen={setPhonePeModalOpen} />
    </View>
  );
});
