import React from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { TouchableOpacity } from '../../components/Touchable';
import { KeyboardAvoidingView } from '../../components/KeyboardAvoidingView';
import { AppIcon } from '../../components/AppIcon';
import { Button, DatePickerField, Field, SelectField } from '../../components/UI';
import { styles } from '../HisabScreen.styles';

export type HisabEntryModalProps = {
  manualModalVisible: boolean;
  cancelManualEdit: () => void;
  setManualModalVisible: React.Dispatch<React.SetStateAction<boolean>>;
  sheetBottomPadding: number;
  theme: import('../../theme/appTheme').AppTheme;
  form: any;
  manual: any;
  setManual: (manual: any) => void;
  categories: string[];
  paymentMethods: string[];
  saveManual: () => boolean | void;
  setPhonePeModalOpen: (open: boolean) => void;
};

export function HisabEntryModal({ manualModalVisible, cancelManualEdit, setManualModalVisible, sheetBottomPadding, theme, form, manual, setManual, categories, paymentMethods, saveManual, setPhonePeModalOpen }: HisabEntryModalProps) {
  return (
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
  );
}
