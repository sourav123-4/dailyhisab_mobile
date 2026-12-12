import React from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { TouchableOpacity } from '../../components/Touchable';
import { KeyboardAvoidingView } from '../../components/KeyboardAvoidingView';
import { AppIcon } from '../../components/AppIcon';
import { DatePickerField } from '../../components/UI';
import { styles } from '../HisabScreen.styles';
import { getCategoryVisual } from './TransactionRowCard';

export type HisabFilterModalProps = {
  filterModalVisible: boolean;
  setFilterModalVisible: React.Dispatch<React.SetStateAction<boolean>>;
  setOpenDropdown: React.Dispatch<React.SetStateAction<"category" | "type" | "payment" | null>>;
  sheetBottomPadding: number;
  theme: import('../../theme/appTheme').AppTheme;
  openDropdown: "category" | "type" | "payment" | null;
  selectedType: string;
  setSelectedType: React.Dispatch<React.SetStateAction<string>>;
  selectedCategory: string;
  categories: string[];
  setSelectedCategory: React.Dispatch<React.SetStateAction<string>>;
  onSelectCategory: ((category: string, type?: string | undefined) => void) | undefined;
  selectedPayment: string;
  paymentMethods: string[];
  setSelectedPayment: React.Dispatch<React.SetStateAction<string>>;
  startDate: string;
  setStartDate: React.Dispatch<React.SetStateAction<string>>;
  endDate: string;
  setEndDate: React.Dispatch<React.SetStateAction<string>>;
  minAmount: string;
  setMinAmount: React.Dispatch<React.SetStateAction<string>>;
  maxAmount: string;
  setMaxAmount: React.Dispatch<React.SetStateAction<string>>;
  clearAllFilters: () => void;
  filteredTxs: import('../../types/index').Transaction[];
};

export function HisabFilterModal({ filterModalVisible, setFilterModalVisible, setOpenDropdown, sheetBottomPadding, theme, openDropdown, selectedType, setSelectedType, selectedCategory, categories, setSelectedCategory, onSelectCategory, selectedPayment, paymentMethods, setSelectedPayment, startDate, setStartDate, endDate, setEndDate, minAmount, setMinAmount, maxAmount, setMaxAmount, clearAllFilters, filteredTxs }: HisabFilterModalProps) {
  return (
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
  );
}
