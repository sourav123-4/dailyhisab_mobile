import React from 'react';
import { formatRecordDate, localDateISO } from '../../utils/date';
import { emiFor, loanPlan } from '../../utils/loanMath';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { TouchableOpacity } from '../../components/Touchable';
import { KeyboardAvoidingView } from '../../components/KeyboardAvoidingView';
import { Button, Field, money } from '../../components/UI';
import { AppIcon } from '../../components/AppIcon';
import { styles } from '../LoansScreen.styles';

export type LoanFormModalProps = {
  addModalVisible: boolean;
  setAddModalVisible: React.Dispatch<React.SetStateAction<boolean>>;
  sheetBottomPadding: number;
  theme: import('../../theme/appTheme').AppTheme;
  editingLoanId: string | null;
  loanForm: { name: string; lender: string; principal: string; remaining: string; monthlyEmi: string; interestRate: string; emiDay: string; tenureMonths: string; credit: boolean; };
  setLoanForm: React.Dispatch<React.SetStateAction<{ name: string; lender: string; principal: string; remaining: string; monthlyEmi: string; interestRate: string; emiDay: string; tenureMonths: string; credit: boolean; }>>;
  state: import('../../types/index').HisabState;
  handleSaveLoan: () => void;
};

export function LoanFormModal({ addModalVisible, setAddModalVisible, sheetBottomPadding, theme, editingLoanId, loanForm, setLoanForm, state, handleSaveLoan }: LoanFormModalProps) {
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
                <Text style={[styles.modalTitle, { color: theme.text }]}>{editingLoanId ? 'Edit Loan / EMI' : 'Add New Loan / EMI'}</Text>
                <Text style={[styles.modalSub, { color: theme.subtle }]}>
                  Track loan repayment, principal balance and monthly EMI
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
              {/* Lender Selector Chips */}
              <View style={styles.modalSection}>
                <Text style={[styles.modalFieldLabel, { color: theme.text }]}>Bank / Lender</Text>
                <View style={styles.lenderChipsRow}>
                  {['IDFC Bank', 'HDFC Bank', 'SBI Bank', 'Bajaj Finserv', 'ICICI Bank', 'Axis Bank'].map(b => {
                    const sel = loanForm.lender === b;
                    return (
                      <TouchableOpacity
                        key={b}
                        onPress={() => setLoanForm({ ...loanForm, lender: b })}
                        style={[
                          styles.lenderSelectChip,
                          sel
                            ? { backgroundColor: theme.primary, borderColor: theme.primary }
                            : { backgroundColor: theme.surfaceAlt || 'rgba(148, 163, 184, 0.08)', borderColor: theme.borderSoft || theme.border },
                        ]}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.lenderSelectChipText,
                            { color: sel ? '#ffffff' : theme.text, fontWeight: sel ? '800' : '500' },
                          ]}
                        >
                          {b}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
    
              {/* Loan Name */}
              <Field
                label="Loan Name *"
                value={loanForm.name}
                onChangeText={v => setLoanForm({ ...loanForm, name: v })}
                placeholder="e.g. IDFC Credit Card Loan, Car EMI..."
                autoFocus
              />
    
              {/* Principal and Remaining */}
              <View style={styles.twoColsRow}>
                <View style={{ flex: 1 }}>
                  <Field
                    label="Remaining Amount (₹) *"
                    value={loanForm.remaining}
                    onChangeText={v => setLoanForm({ ...loanForm, remaining: v })}
                    placeholder="0.00"
                    keyboardType="decimal-pad"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Field
                    label="Total Principal (₹)"
                    value={loanForm.principal}
                    onChangeText={v => setLoanForm({ ...loanForm, principal: v })}
                    placeholder="0.00"
                    keyboardType="decimal-pad"
                  />
                </View>
              </View>
    
              {/* Monthly EMI and Due Day */}
              <View style={styles.twoColsRow}>
                <View style={{ flex: 1 }}>
                  <Field
                    label="Monthly EMI (₹) *"
                    value={loanForm.monthlyEmi}
                    onChangeText={v => setLoanForm({ ...loanForm, monthlyEmi: v })}
                    placeholder="0.00"
                    keyboardType="decimal-pad"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Field
                    label="EMI Due Day (1-31)"
                    value={loanForm.emiDay}
                    onChangeText={v => setLoanForm({ ...loanForm, emiDay: v })}
                    placeholder="5"
                    keyboardType="number-pad"
                    maxLength={2}
                  />
                </View>
              </View>
    
              {/* Interest rate and tenure: the EMI, payoff date and interest are worked out */}
              <View style={styles.twoColsRow}>
                <View style={{ flex: 1 }}>
                  <Field
                    label="Interest rate (% a year)"
                    value={loanForm.interestRate}
                    onChangeText={v => setLoanForm({ ...loanForm, interestRate: v })}
                    placeholder="e.g. 10.5"
                    keyboardType="decimal-pad"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Field
                    label="Tenure left (months)"
                    value={loanForm.tenureMonths}
                    onChangeText={v => setLoanForm({ ...loanForm, tenureMonths: v })}
                    placeholder="e.g. 60"
                    keyboardType="number-pad"
                  />
                </View>
              </View>
              {(() => {
                const bal = parseFloat(loanForm.remaining) || 0;
                const rate = parseFloat(loanForm.interestRate) || 0;
                const tenure = Math.round(parseFloat(loanForm.tenureMonths) || 0);
                const suggested = bal > 0 && tenure > 0 ? Math.round(emiFor(bal, rate, tenure)) : 0;
                const emi = parseFloat(loanForm.monthlyEmi) || 0;
                const plan = loanPlan(
                  { id: 'preview', name: loanForm.name, lender: loanForm.lender, totalPrincipal: bal, remainingAmount: bal, monthlyEmi: emi, interestRate: rate, emiDay: parseInt(loanForm.emiDay, 10) || 5, status: 'Active' },
                  localDateISO(),
                );
                const tooSmall = bal > 0 && emi > 0 && rate > 0 && emi <= (bal * rate) / 1200;
                return (
                  <>
                    {suggested > 0 && Math.abs(suggested - emi) >= 1 ? (
                      <TouchableOpacity
                        onPress={() => setLoanForm({ ...loanForm, monthlyEmi: String(suggested) })}
                        style={[styles.emiSuggest, { backgroundColor: theme.primarySoft, borderColor: theme.primary }]}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.emiSuggestText, { color: theme.primary }]}>
                          Use EMI {money(suggested, state.currency)} ({tenure} months at {rate}%) ›
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                    {tooSmall ? (
                      <Text style={[styles.emiWarn, { color: theme.danger }]}>This EMI does not cover the monthly interest, so the loan would never close.</Text>
                    ) : plan ? (
                      <View style={[styles.planBox, { backgroundColor: theme.surfaceAlt, borderColor: theme.borderSoft }]}>
                        <Text style={[styles.planTitle, { color: theme.text }]}>
                          {plan.emisLeft} EMIs left · paid off {formatRecordDate(plan.payoffDate).label}
                        </Text>
                        <Text style={[styles.planSub, { color: theme.muted }]}>
                          {rate > 0
                            ? `Interest still to pay ${money(plan.interestLeft, state.currency)} · next EMI: ${money(plan.next.interest, state.currency)} interest + ${money(plan.next.principal, state.currency)} principal`
                            : 'No interest entered: the whole EMI reduces the loan.'}
                        </Text>
                      </View>
                    ) : null}
                  </>
                );
              })()}
    
              {!editingLoanId ? (
                <TouchableOpacity
                  onPress={() => setLoanForm({ ...loanForm, credit: !loanForm.credit })}
                  activeOpacity={0.8}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: loanForm.credit }}
                  style={[styles.creditRow, { backgroundColor: loanForm.credit ? theme.successSoft : theme.surfaceAlt, borderColor: loanForm.credit ? theme.success : theme.borderSoft }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.planTitle, { color: theme.text }]}>Loan amount paid into my account</Text>
                    <Text style={[styles.planSub, { color: theme.muted }]}>
                      {loanForm.credit
                        ? 'The loan amount is added to your balance today (personal loans).'
                        : 'Off: the money went to a seller or bank (home, car, gold loans).'}
                    </Text>
                  </View>
                  <View style={[styles.creditToggle, { backgroundColor: loanForm.credit ? theme.success : theme.border }]}>
                    <View style={[styles.creditKnob, { alignSelf: loanForm.credit ? 'flex-end' : 'flex-start' }]} />
                  </View>
                </TouchableOpacity>
              ) : null}
    
              <View style={{ marginTop: 16, marginBottom: 24 }}>
                <Button
                  label="Save Loan Account"
                  onPress={handleSaveLoan}
                  tone="primary"
                />
              </View>
            </ScrollView>
          </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
