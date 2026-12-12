import React from 'react';
import { depositInfo } from '../../utils/depositMath';
import { FD_CATEGORY, PPF_CATEGORY, RD_CATEGORY, SAVINGS_BOX_CATEGORY } from '../../utils/investmentEntry';
import { Modal, ScrollView, Text, View } from 'react-native';
import { TouchableOpacity } from '../../components/Touchable';
import { KeyboardAvoidingView } from '../../components/KeyboardAvoidingView';
import { Button, Field, money } from '../../components/UI';
import { AppIcon } from '../../components/AppIcon';
import { formatRecordDate, localDateISO } from '../../utils/date';
import { styles } from '../InvestmentsScreen.styles';

export type InvestmentFormModalProps = {
  addModalVisible: boolean;
  setAddModalVisible: React.Dispatch<React.SetStateAction<boolean>>;
  sheetBottomPadding: number;
  theme: import('../../theme/appTheme').AppTheme;
  editingInvId: string | null;
  invForm: { name: string; platform: string; category: string; type: string; status: "active" | "completed"; currentValue: string; totalInvested: string; monthlySip: string; notes: string; deductNow: boolean; interestRate: string; tenureMonths: string; targetAmount: string; };
  pickCategory: (cat: string) => void;
  setInvForm: React.Dispatch<React.SetStateAction<{ name: string; platform: string; category: string; type: string; status: "active" | "completed"; currentValue: string; totalInvested: string; monthlySip: string; notes: string; deductNow: boolean; interestRate: string; tenureMonths: string; targetAmount: string; }>>;
  isBox: boolean;
  isFD: boolean;
  isRD: boolean;
  state: import('../../types/index').HisabState;
  handleSaveInvestment: () => void;
};

export function InvestmentFormModal({ addModalVisible, setAddModalVisible, sheetBottomPadding, theme, editingInvId, invForm, pickCategory, setInvForm, isBox, isFD, isRD, state, handleSaveInvestment }: InvestmentFormModalProps) {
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
        style={styles.modalOverlay}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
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
              <Text style={[styles.modalTitle, { color: theme.text }]}>
                {editingInvId ? 'Edit Investment / SIP' : 'Add Investment / SIP'}
              </Text>
              <Text style={[styles.modalSub, { color: theme.subtle }]}>
                Track your stock, mutual fund, IPO, or monthly SIP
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
              {/* Category Selection Chips */}
              <View style={styles.modalSection}>
                <Text style={[styles.modalFieldLabel, { color: theme.text }]}>Asset Category</Text>
                <View style={styles.categoryChipsRow}>
                  {[FD_CATEGORY, RD_CATEGORY, SAVINGS_BOX_CATEGORY, 'Mutual Fund', 'Equity / Stocks', PPF_CATEGORY, 'Gold / Crypto', 'IPO', 'Derivatives'].map(cat => {
                    const sel = invForm.category === cat;
                    return (
                      <TouchableOpacity
                        key={cat}
                        onPress={() => pickCategory(cat)}
                        style={[
                          styles.categorySelectChip,
                          sel
                            ? { backgroundColor: theme.primary, borderColor: theme.primary }
                            : { backgroundColor: theme.surfaceAlt || 'rgba(148, 163, 184, 0.08)', borderColor: theme.borderSoft || theme.border },
                        ]}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.categorySelectChipText,
                            { color: sel ? '#ffffff' : theme.text, fontWeight: sel ? '800' : '500' },
                          ]}
                        >
                          {cat}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
    
              {/* Asset Name Field */}
              <Field
                label="Asset / Fund Name *"
                value={invForm.name}
                onChangeText={v => setInvForm({ ...invForm, name: v })}
                placeholder="e.g. Parag Parikh Flexi Cap, Tata Motors..."
                autoFocus
              />
    
              {/* Platform Selector Chips (a savings box is kept at home) */}
              {!isBox ? (
              <View style={styles.modalSection}>
                <Text style={[styles.modalFieldLabel, { color: theme.text }]}>Broker / Platform</Text>
                <View style={styles.categoryChipsRow}>
                  {['Groww', 'Zerodha', 'SBI MF', 'Upstox', 'Angel One', 'IndMoney'].map(plat => {
                    const sel = invForm.platform === plat;
                    return (
                      <TouchableOpacity
                        key={plat}
                        onPress={() => setInvForm({ ...invForm, platform: plat })}
                        style={[
                          styles.categorySelectChip,
                          sel
                            ? { backgroundColor: theme.primary, borderColor: theme.primary }
                            : { backgroundColor: theme.surfaceAlt || 'rgba(148, 163, 184, 0.08)', borderColor: theme.borderSoft || theme.border },
                        ]}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.categorySelectChipText,
                            { color: sel ? '#ffffff' : theme.text, fontWeight: sel ? '800' : '500' },
                          ]}
                        >
                          {plat}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
              ) : null}
    
              {/* Savings box: money to put in now, and what it is for */}
              {isBox ? (
                <View style={styles.twoColsRow}>
                  {!editingInvId ? (
                    <View style={{ flex: 1 }}>
                      <Field
                        label="Put in now (₹)"
                        value={invForm.totalInvested}
                        onChangeText={v => setInvForm({ ...invForm, totalInvested: v })}
                        placeholder="e.g. 5000"
                        keyboardType="decimal-pad"
                      />
                    </View>
                  ) : null}
                  <View style={{ flex: 1 }}>
                    <Field
                      label="Target (₹, optional)"
                      value={invForm.targetAmount}
                      onChangeText={v => setInvForm({ ...invForm, targetAmount: v })}
                      placeholder="e.g. 50000"
                      keyboardType="decimal-pad"
                    />
                  </View>
                </View>
              ) : null}
              {isBox && editingInvId ? (
                <Text style={{ color: theme.muted, fontSize: 12, lineHeight: 17, marginBottom: 8 }}>
                  To change the money inside, use + Add money or Take out on the box.
                </Text>
              ) : null}
    
              {/* Current Value and Total Invested (2 Cols) */}
              {!isBox ? (
              <View style={styles.twoColsRow}>
                <View style={{ flex: 1 }}>
                  <Field
                    label={isFD ? 'Value today / maturity (₹)' : isRD ? 'Value today (₹)' : 'Current Value (₹) *'}
                    value={invForm.currentValue}
                    onChangeText={v => setInvForm({ ...invForm, currentValue: v })}
                    placeholder="0.00"
                    keyboardType="decimal-pad"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Field
                    label={isFD ? 'Deposit amount (₹) *' : isRD ? 'Deposited so far (₹)' : 'Total Invested (₹)'}
                    value={invForm.totalInvested}
                    onChangeText={v => setInvForm({ ...invForm, totalInvested: v })}
                    placeholder="0.00"
                    keyboardType="decimal-pad"
                  />
                </View>
              </View>
              ) : null}
    
              {/* Monthly SIP / RD deposit (an FD is one deposit, so it has none) */}
              {!isFD && !isBox ? (
              <Field
                label={isRD ? 'Monthly RD deposit (₹) *' : 'Monthly SIP Amount (₹) (Optional)'}
                value={invForm.monthlySip}
                onChangeText={v => setInvForm({ ...invForm, monthlySip: v })}
                placeholder={isRD ? 'e.g. 2000' : '0.00 (leave 0 if not a recurring SIP)'}
                keyboardType="decimal-pad"
              />
              ) : null}
    
              {/* Quick Presets */}
              {!isFD && !isBox ? (
              <View style={styles.quickPresetsRow}>
                {['500', '1000', '2500', '5000'].map(amt => (
                  <TouchableOpacity
                    key={amt}
                    onPress={() => setInvForm({ ...invForm, monthlySip: amt })}
                    style={[
                      styles.quickPresetChip,
                      {
                        backgroundColor: theme.surfaceAlt || 'rgba(148, 163, 184, 0.08)',
                        borderColor: theme.borderSoft || theme.border,
                      },
                    ]}
                  >
                    <Text style={[styles.quickPresetText, { color: theme.text }]}>
                      +₹{amt} {isRD ? 'RD' : 'SIP'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              ) : null}
    
              {/* FD / RD: interest rate and tenure, with the maturity worked out */}
              {isFD || isRD ? (
                <>
                  <View style={styles.twoColsRow}>
                    <View style={{ flex: 1 }}>
                      <Field
                        label="Interest rate (% a year)"
                        value={invForm.interestRate}
                        onChangeText={v => setInvForm({ ...invForm, interestRate: v })}
                        placeholder="e.g. 7.1"
                        keyboardType="decimal-pad"
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Field
                        label="Tenure (months)"
                        value={invForm.tenureMonths}
                        onChangeText={v => setInvForm({ ...invForm, tenureMonths: v })}
                        placeholder="e.g. 12"
                        keyboardType="number-pad"
                      />
                    </View>
                  </View>
                  <View style={styles.quickPresetsRow}>
                    {[6, 12, 24, 36, 60].map(m => (
                      <TouchableOpacity
                        key={m}
                        onPress={() => setInvForm({ ...invForm, tenureMonths: String(m) })}
                        style={[styles.quickPresetChip, { backgroundColor: invForm.tenureMonths === String(m) ? theme.primarySoft : theme.surfaceAlt, borderColor: invForm.tenureMonths === String(m) ? theme.primary : theme.borderSoft }]}
                      >
                        <Text style={[styles.quickPresetText, { color: theme.text }]}>{m >= 12 && m % 12 === 0 ? `${m / 12} yr` : `${m} mo`}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  {(() => {
                    const preview = depositInfo(
                      {
                        id: 'preview',
                        name: invForm.name,
                        category: invForm.category,
                        type: invForm.type,
                        monthlySip: parseFloat(invForm.monthlySip) || 0,
                        totalInvested: parseFloat(invForm.totalInvested) || (isRD ? parseFloat(invForm.monthlySip) || 0 : 0),
                        currentValue: 0,
                        platform: '',
                        startDate: localDateISO(),
                        interestRate: parseFloat(invForm.interestRate) || 0,
                        tenureMonths: Math.round(parseFloat(invForm.tenureMonths) || 0),
                      },
                      localDateISO(),
                    );
                    if (!preview) return null;
                    return (
                      <View style={[styles.maturityBox, { backgroundColor: theme.successSoft, borderColor: theme.success }]}>
                        <Text style={[styles.maturityLabel, { color: theme.muted }]}>At maturity · {formatRecordDate(preview.maturityDate).label}</Text>
                        <Text style={[styles.maturityValue, { color: theme.text }]}>{money(preview.maturityValue, state.currency)}</Text>
                        <Text style={[styles.maturitySub, { color: theme.success }]}>+ {money(preview.interestToMaturity, state.currency)} interest</Text>
                      </View>
                    );
                  })()}
                </>
              ) : null}
    
              {/* Take the money from the balance (new investments only) */}
              {!editingInvId ? (
                <TouchableOpacity
                  onPress={() => setInvForm({ ...invForm, deductNow: !invForm.deductNow })}
                  activeOpacity={0.8}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: invForm.deductNow }}
                  style={[styles.deductRow, { backgroundColor: invForm.deductNow ? theme.primarySoft : theme.surfaceAlt, borderColor: invForm.deductNow ? theme.primary : theme.borderSoft }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.deductTitle, { color: theme.text }]}>Take this from my balance</Text>
                    <Text style={[styles.deductSub, { color: theme.muted }]}>
                      {invForm.deductNow
                        ? `${isRD ? 'The first deposit' : 'The amount'} is recorded today as an investment, so it comes out of this month's money and your balance.`
                        : 'Off: only tracks the holding (for money invested before you used the app).'}
                    </Text>
                  </View>
                  <View style={[styles.deductToggle, { backgroundColor: invForm.deductNow ? theme.primary : theme.border }]}>
                    <View style={[styles.deductKnob, { alignSelf: invForm.deductNow ? 'flex-end' : 'flex-start' }]} />
                  </View>
                </TouchableOpacity>
              ) : null}
    
              {/* Investment Status (Active vs Completed / All Done) */}
              <View style={styles.modalSection}>
                <Text style={[styles.modalFieldLabel, { color: theme.text }]}>Investment Status</Text>
                <View style={styles.categoryChipsRow}>
                  {[
                    { key: 'active', label: 'Active 📈' },
                    { key: 'completed', label: 'All Done / Completed ✅' },
                  ].map(st => {
                    const sel = (invForm.status || 'active') === st.key;
                    return (
                      <TouchableOpacity
                        key={st.key}
                        onPress={() => setInvForm({ ...invForm, status: st.key as any })}
                        style={[
                          styles.categorySelectChip,
                          sel
                            ? { backgroundColor: st.key === 'completed' ? theme.success : theme.primary, borderColor: st.key === 'completed' ? theme.success : theme.primary }
                            : { backgroundColor: theme.surfaceAlt || 'rgba(148, 163, 184, 0.08)', borderColor: theme.borderSoft || theme.border },
                        ]}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.categorySelectChipText,
                            { color: sel ? '#ffffff' : theme.text, fontWeight: sel ? '800' : '500' },
                          ]}
                        >
                          {st.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
    
              {/* Modal Footer Save Button */}
              <View style={{ marginTop: 16, marginBottom: 24 }}>
                <Button
                  label={editingInvId ? 'Update Asset' : 'Save Investment Asset'}
                  onPress={handleSaveInvestment}
                  tone="primary"
                />
              </View>
            </ScrollView>
          </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
