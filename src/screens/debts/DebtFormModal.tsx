import React from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { TouchableOpacity } from '../../components/Touchable';
import { KeyboardAvoidingView } from '../../components/KeyboardAvoidingView';
import { Button, Field } from '../../components/UI';
import { AppIcon } from '../../components/AppIcon';
import { styles } from '../DebtsScreen.styles';

export type DebtFormModalProps = {
  addModalVisible: boolean;
  setAddModalVisible: React.Dispatch<React.SetStateAction<boolean>>;
  sheetBottomPadding: number;
  theme: import('../../theme/appTheme').AppTheme;
  editingId: string | null;
  setDebtForm: React.Dispatch<React.SetStateAction<{ personName: string; type: "lent" | "borrowed"; amount: string; dueDate: string; notes: string; interestRate: string; }>>;
  debtForm: { personName: string; type: "lent" | "borrowed"; amount: string; dueDate: string; notes: string; interestRate: string; };
  handleSaveDebt: () => void;
};

export function DebtFormModal({ addModalVisible, setAddModalVisible, sheetBottomPadding, theme, editingId, setDebtForm, debtForm, handleSaveDebt }: DebtFormModalProps) {
  return (
    <Modal
      visible={addModalVisible}
      animationType="slide"
      transparent
      statusBarTranslucent navigationBarTranslucent
      onRequestClose={() => setAddModalVisible(false)}
    >
      <KeyboardAvoidingView
        behavior="padding"
        style={styles.modalBackdrop}
      >
        <Pressable
          style={styles.modalBackdropPressable}
          onPress={() => setAddModalVisible(false)}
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
              <Text style={[styles.modalTitle, { color: theme.text }]}>{editingId ? 'Edit Udhar Record' : 'Add Udhar Record'}</Text>
              <Text style={[styles.modalSub, { color: theme.subtle }]}>
                Track money given to or taken from friends and family
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setAddModalVisible(false)}
                style={[styles.modalCloseBtn, { backgroundColor: theme.surfaceAlt || 'rgba(0,0,0,0.05)' }]}
              >
                <AppIcon name="close" size={13} color={theme.text} />
              </TouchableOpacity>
            </View>
    
            <ScrollView
              showsVerticalScrollIndicator={false}
              style={{ flexShrink: 1 }}
              contentContainerStyle={{ paddingBottom: 32 }}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
            >
              {/* Lent vs Borrowed Switch */}
              <View style={styles.typeSwitchRow}>
                <TouchableOpacity
                  onPress={() => setDebtForm({ ...debtForm, type: 'lent' })}
                  style={[
                    styles.typeSwitchBtn,
                    debtForm.type === 'lent'
                      ? { backgroundColor: theme.success, borderColor: theme.success }
                      : { backgroundColor: theme.surfaceAlt || '#f1f5f9', borderColor: theme.borderSoft || theme.border },
                  ]}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.typeSwitchText,
                      { color: debtForm.type === 'lent' ? '#ffffff' : theme.text, fontWeight: '800' },
                    ]}
                  >
                    💚 I Lent Money (To Receive)
                  </Text>
                </TouchableOpacity>
    
                <TouchableOpacity
                  onPress={() => setDebtForm({ ...debtForm, type: 'borrowed' })}
                  style={[
                    styles.typeSwitchBtn,
                    debtForm.type === 'borrowed'
                      ? { backgroundColor: theme.danger, borderColor: theme.danger }
                      : { backgroundColor: theme.surfaceAlt || '#f1f5f9', borderColor: theme.borderSoft || theme.border },
                  ]}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.typeSwitchText,
                      { color: debtForm.type === 'borrowed' ? '#ffffff' : theme.text, fontWeight: '800' },
                    ]}
                  >
                    🔴 I Borrowed (To Pay)
                  </Text>
                </TouchableOpacity>
              </View>
    
              {/* Person Name */}
              <Field
                label="Person Name *"
                value={debtForm.personName}
                onChangeText={v => setDebtForm({ ...debtForm, personName: v })}
                placeholder="e.g. Tapas Mamu, Rahul Sharma..."
                autoFocus={!editingId}
              />
    
              {/* Amount */}
              <Field
                label="Amount (₹) *"
                value={debtForm.amount}
                onChangeText={v => setDebtForm({ ...debtForm, amount: v })}
                placeholder="0.00"
                keyboardType="decimal-pad"
              />
    
              {/* Interest (optional): % a year, or the common "₹2 per ₹100 a month" (24% a year) */}
              <Field
                label="Interest (% a year, optional)"
                value={debtForm.interestRate}
                onChangeText={v => setDebtForm({ ...debtForm, interestRate: v })}
                placeholder="e.g. 24 (= ₹2 per ₹100 a month)"
                keyboardType="decimal-pad"
              />
              <View style={styles.quickPresetsRow}>
                {[['₹1/100 a month', '12'], ['₹2/100 a month', '24'], ['₹3/100 a month', '36']].map(([label, rate]) => (
                  <TouchableOpacity
                    key={rate}
                    onPress={() => setDebtForm({ ...debtForm, interestRate: debtForm.interestRate === rate ? '' : rate })}
                    style={[styles.quickPresetChip, { backgroundColor: debtForm.interestRate === rate ? theme.primarySoft : theme.surfaceAlt, borderColor: debtForm.interestRate === rate ? theme.primary : theme.borderSoft }]}
                  >
                    <Text style={[styles.quickPresetText, { color: theme.text }]}>{label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
    
              {/* Quick Presets */}
              <View style={styles.quickPresetsRow}>
                {['500', '1000', '2000', '5000'].map(amt => (
                  <TouchableOpacity
                    key={amt}
                    onPress={() => setDebtForm({ ...debtForm, amount: amt })}
                    style={[
                      styles.quickPresetChip,
                      {
                        backgroundColor: theme.surfaceAlt || 'rgba(148, 163, 184, 0.08)',
                        borderColor: theme.borderSoft || theme.border,
                      },
                    ]}
                  >
                    <Text style={[styles.quickPresetText, { color: theme.text }]}>
                      +₹{amt}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
    
              {/* Due Date & Notes */}
              <Field
                label="Due / Expected Return Date"
                value={debtForm.dueDate}
                onChangeText={v => setDebtForm({ ...debtForm, dueDate: v })}
                placeholder="e.g. 15 Sep 2026, Next week, Anytime"
              />
    
              <Field
                label="Reason / Notes"
                value={debtForm.notes}
                onChangeText={v => setDebtForm({ ...debtForm, notes: v })}
                placeholder="e.g. For urgent medical work, dinner share..."
              />
    
              <View style={{ marginTop: 16, marginBottom: 24 }}>
                <Button
                  label={editingId ? 'Save Changes' : 'Save Udhar Record'}
                  onPress={handleSaveDebt}
                  tone="primary"
                />
              </View>
            </ScrollView>
          </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
