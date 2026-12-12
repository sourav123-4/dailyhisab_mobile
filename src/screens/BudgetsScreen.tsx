import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { TouchableOpacity } from '../components/Touchable';
import { KeyboardAvoidingView } from '../components/KeyboardAvoidingView';
import { money } from '../components/UI';
import { CreditCard, HisabPatch, HisabState, SavingsGoal, Transaction } from '../types';
import { useAppTheme } from '../theme/appTheme';
import { AppIcon } from '../components/AppIcon';
import { useHisabAction } from '../navigation/HisabAppContext';
import { PinSetupModal, PinSetupMode } from '../components/PinSetupModal';
import appConfig from '../../app.json';
import { useSheetBottomPadding } from '../components/useSheetBottomPadding';
import { styles } from './BudgetsScreen.styles';

const getLocalAuth = () => {
  try {
    const mod = require('expo-local-authentication');
    if (mod && typeof mod.hasHardwareAsync === 'function') {
      return mod;
    }
    return null;
  } catch {
    return null;
  }
};

export const BudgetsScreen = React.memo(function BudgetsScreen({
  state,
  setState,
  defaultState,
  txs,
  form,
  setForm,
  localOnly,
  user,
  backupText,
  setBackupText,
  importText,
  setImportText,
  numeric,
  patch,
  addCreditCard,
  removeCreditCard,
  recordCardPayment,
  getCreditCardSpend,
  addGoal,
  removeGoal,
  contributeGoal,
  syncStatus,
  buildBackup,
  importBackup,
  onOpenAuth,
  logoutUser,
}: {
  state: HisabState;
  setState: (state: HisabState) => void;
  defaultState: HisabState;
  txs: Transaction[];
  form: any;
  setForm: (form: any) => void;
  localOnly: boolean;
  user: any;
  syncStatus?: string;
  backupText: string;
  setBackupText: (text: string) => void;
  importText: string;
  setImportText: (text: string) => void;
  numeric: (v: any) => number;
  patch: HisabPatch;
  addCreditCard: () => void;
  removeCreditCard: (id: string) => void;
  recordCardPayment: (card: CreditCard) => void;
  getCreditCardSpend: (cardId: string) => number;
  addGoal: () => void;
  removeGoal: (id: string) => void;
  contributeGoal: (goal: SavingsGoal) => void;
  buildBackup: () => void;
  importBackup: () => void;
  onOpenAuth: () => void;
  logoutUser: () => void;
}) {
  const theme = useAppTheme();
  const setActiveModalOpen = useHisabAction('setActiveModalOpen');
  const setAppLockPin = useHisabAction('setAppLockPin');
  const [pinSetupMode, setPinSetupMode] = useState<PinSetupMode | null>(null);
  const [biometricAvailable, setBiometricAvailable] = useState(true);
  const [activeSheet, setActiveSheet] = useState<null | 'appearance' | 'security' | 'budgets' | 'backup'>(null);

  useEffect(() => {
    setActiveModalOpen(Boolean(activeSheet));
    return () => {
      setActiveModalOpen(false);
    };
  }, [activeSheet, setActiveModalOpen]);

  useEffect(() => {
    try {
      const LocalAuth = getLocalAuth();
      if (LocalAuth) {
        LocalAuth.hasHardwareAsync()
          .then((hasHw: boolean) => {
            if (hasHw) {
              LocalAuth.isEnrolledAsync()
                .then((enrolled: boolean) => setBiometricAvailable(enrolled))
                .catch(() => undefined);
            }
          })
          .catch(() => undefined);
      }
    } catch {
      setBiometricAvailable(true);
    }
  }, []);

  const themeList: Array<{ id: 'light' | 'midnight' | 'emerald' | 'oled'; label: string; previewBg: string; heroColor: string; textColor: string }> = [
    { id: 'light', label: 'Purple Light', previewBg: '#f8fafc', heroColor: theme.primary, textColor: '#0f172a' },
    { id: 'midnight', label: 'Midnight', previewBg: '#0f172a', heroColor: '#1e293b', textColor: '#f8fafc' },
    { id: 'emerald', label: 'Emerald', previewBg: '#041411', heroColor: '#065f46', textColor: '#ecfdf5' },
    { id: 'oled', label: 'OLED Black', previewBg: '#000000', heroColor: '#18181b', textColor: '#fafafa' },
  ];

  const totalBudget = useMemo(
    () => Object.values(state.budgets).reduce((sum, value) => sum + numeric(value), 0),
    [state.budgets, numeric],
  );

  const monthlySpend = useMemo(
    () => txs.filter(tx => tx.type === 'expense').reduce((sum, tx) => sum + tx.amount, 0),
    [txs],
  );

  const remainingBudget = Math.max(0, totalBudget - monthlySpend);
  const budgetUsagePercent = totalBudget > 0 ? Math.min(100, Math.round((monthlySpend / totalBudget) * 100)) : 0;
  const pinEnabled = Boolean(state.pinEnabled);
  const biometricEnabled = state.biometricEnabled !== false;

  const currentThemeLabel = themeList.find(t => t.id === (state.theme || 'light'))?.label || 'Purple Light';

  const userInitial = (user?.displayName?.[0] || user?.email?.[0] || 'G').toUpperCase();
  const userName = user?.displayName || user?.email?.split('@')[0] || 'Guest User';
  const userEmail = user?.email || (localOnly || user?.isAnonymous ? 'Offline mode · saved on this phone only' : 'Not signed in');

  return (
    <View style={styles.screen}>
      {/* ========================================================================= */}
      {/* 1. HERO CARD */}
      {/* ========================================================================= */}
      <View style={[styles.heroCard, { backgroundColor: theme.hero, borderColor: theme.heroBorder }]}>
        <View style={styles.heroTopRow}>
          <View style={[styles.heroIconBox, { backgroundColor: 'rgba(124, 58, 237, 0.35)', borderColor: '#a78bfa' }]}>
            <AppIcon name="wallet" size={24} color="#c4b5fd" />
          </View>
          <View style={styles.heroCopy}>
            <Text style={styles.heroKicker}>BUDGETS & FINANCIAL HEALTH</Text>
            <Text style={styles.heroMainAmount} numberOfLines={1} adjustsFontSizeToFit>
              {money(monthlySpend, state.currency)}
            </Text>
            <Text style={styles.heroSubText} numberOfLines={1}>
              {totalBudget > 0 ? `${budgetUsagePercent}% of ${money(totalBudget, state.currency)} monthly budget` : 'No monthly budget set yet'}
            </Text>
          </View>
        </View>

        {/* Budget Progress Bar */}
        <View style={styles.heroTrackWrap}>
          <View style={styles.heroTrackHeader}>
            <Text style={styles.heroTrackLabel}>Budget Utilization</Text>
            <Text style={styles.heroTrackVal}>{budgetUsagePercent}%</Text>
          </View>
          <View style={styles.heroTrackBg}>
            <View
              style={[
                styles.heroTrackFill,
                {
                  width: `${budgetUsagePercent}%`,
                  backgroundColor: budgetUsagePercent > 90 ? theme.danger : budgetUsagePercent > 70 ? theme.warning : '#a78bfa',
                },
              ]}
            />
          </View>
        </View>

        <View style={styles.heroFooter}>
          <Text style={styles.heroFooterText}>
            {totalBudget > 0 ? 'Remaining Balance: ' : 'Set category limits to track what is left'}
            {totalBudget > 0 ? <Text style={{ color: '#ffffff', fontWeight: '900' }}>{money(remainingBudget, state.currency)}</Text> : null}
          </Text>
        </View>
      </View>

      {/* ========================================================================= */}
      {/* 2. TOP 3 KPI STAT CARDS */}
      {/* ========================================================================= */}
      <View style={styles.kpiRow}>
        <View style={[styles.kpiCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={[styles.kpiIconBox, { backgroundColor: theme.primarySoft }]}>
            <AppIcon name="wallet" size={14} color={theme.primary} />
          </View>
          <Text style={[styles.kpiValue, { color: theme.text }]} numberOfLines={1} adjustsFontSizeToFit>
            {money(totalBudget, state.currency)}
          </Text>
          <Text style={[styles.kpiLabel, { color: theme.muted }]} numberOfLines={1}>
            Monthly Limit
          </Text>
        </View>

        <View style={[styles.kpiCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={[styles.kpiIconBox, { backgroundColor: theme.dangerSoft }]}>
            <AppIcon name="arrow-down" size={14} color={theme.danger} />
          </View>
          <Text style={[styles.kpiValue, { color: theme.danger }]} numberOfLines={1} adjustsFontSizeToFit>
            {money(monthlySpend, state.currency)}
          </Text>
          <Text style={[styles.kpiLabel, { color: theme.muted }]} numberOfLines={1}>
            Spent So Far
          </Text>
        </View>

        <View style={[styles.kpiCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={[styles.kpiIconBox, { backgroundColor: theme.successSoft }]}>
            <AppIcon name="shield-check" size={14} color={theme.success} />
          </View>
          <Text style={[styles.kpiValue, { color: theme.success }]} numberOfLines={1} adjustsFontSizeToFit>
            {money(remainingBudget, state.currency)}
          </Text>
          <Text style={[styles.kpiLabel, { color: theme.muted }]} numberOfLines={1}>
            Remaining
          </Text>
        </View>
      </View>

      {/* ========================================================================= */}
      {/* 3. QUICK SETTINGS SECTION */}
      {/* ========================================================================= */}
      <View style={styles.sectionWrap}>
        <Text style={[styles.sectionHeading, { color: theme.text }]}>Quick Settings</Text>
        <View style={[styles.menuCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          {/* App Lock */}
          <TouchableOpacity style={styles.menuRow} onPress={() => setActiveSheet('security')} activeOpacity={0.7}>
            <View style={[styles.menuIconWrap, { backgroundColor: '#ede9fe' }]}>
              <AppIcon name="lock" size={17} color={theme.primary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={[styles.menuRowTitle, { color: theme.text }]}>App Lock</Text>
              <Text style={[styles.menuRowSub, { color: state.pinNeedsUpdate ? theme.danger : theme.muted }]}>
                {!pinEnabled ? 'Not set' : state.pinNeedsUpdate ? 'Weak PIN, change it' : biometricEnabled ? 'PIN & biometrics' : 'PIN'}
              </Text>
            </View>
            <Text style={pinEnabled ? styles.greenOnText : [styles.greenOnText, { color: theme.success }, { color: theme.muted }]}>
              {pinEnabled ? 'On ›' : 'Off ›'}
            </Text>
          </TouchableOpacity>

          <View style={[styles.rowDivider, { backgroundColor: theme.borderSoft }]} />

          {/* Monthly Budget */}
          <TouchableOpacity style={styles.menuRow} onPress={() => setActiveSheet('budgets')} activeOpacity={0.7}>
            <View style={[styles.menuIconWrap, { backgroundColor: '#ede9fe' }]}>
              <AppIcon name="wallet" size={17} color={theme.primary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={[styles.menuRowTitle, { color: theme.text }]}>Category Budgets</Text>
              <Text style={[styles.menuRowSub, { color: theme.muted }]}>
                {totalBudget > 0 ? `${money(monthlySpend, state.currency)} of ${money(totalBudget, state.currency)} spent` : 'No limits set · tap to add'}
              </Text>
            </View>
            <AppIcon name="chevron-right" size={16} color={theme.muted} />
          </TouchableOpacity>

          <View style={[styles.rowDivider, { backgroundColor: theme.borderSoft }]} />

          {/* Appearance */}
          <TouchableOpacity style={styles.menuRow} onPress={() => setActiveSheet('appearance')} activeOpacity={0.7}>
            <View style={[styles.menuIconWrap, { backgroundColor: '#ede9fe' }]}>
              <AppIcon name="sliders" size={17} color={theme.primary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={[styles.menuRowTitle, { color: theme.text }]}>Themes & Appearance</Text>
              <Text style={[styles.menuRowSub, { color: theme.muted }]}>{currentThemeLabel}</Text>
            </View>
            <AppIcon name="chevron-right" size={16} color={theme.muted} />
          </TouchableOpacity>
        </View>
      </View>

      {/* ========================================================================= */}
      {/* 4. ACCOUNT SECTION */}
      {/* ========================================================================= */}
      <View style={styles.sectionWrap}>
        <Text style={[styles.sectionHeading, { color: theme.text }]}>Account</Text>
        <View style={[styles.menuCard, { backgroundColor: theme.surface, borderColor: theme.border, padding: 14, gap: 14 }]}>
          <TouchableOpacity style={styles.accountProfileRow} onPress={onOpenAuth} activeOpacity={0.7}>
            <View style={[styles.accountAvatarCircle, { backgroundColor: theme.primary }]}>
              <AppIcon name="user" size={22} color="#ffffff" />
            </View>

            <View style={styles.accountProfileInfo}>
              <Text style={[styles.accountNameText, { color: theme.text }]} numberOfLines={1}>
                {userName}
              </Text>
              <Text style={[styles.accountEmailText, { color: theme.muted }]} numberOfLines={1}>
                {userEmail}
              </Text>
            </View>

            <AppIcon name="chevron-right" size={16} color={theme.muted} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              if (localOnly || !user || user.isAnonymous) {
                onOpenAuth();
              } else {
                logoutUser();
              }
            }}
            // Signing in is a normal action (brand colour); only signing out is styled as a warning.
            style={[
              styles.signOutBtn,
              localOnly || !user || user.isAnonymous
                ? { borderColor: theme.primary, backgroundColor: theme.primary }
                : { borderColor: theme.danger },
            ]}
            activeOpacity={0.8}
          >
            <Text style={[styles.signOutBtnText, { color: theme.danger }, (localOnly || !user || user.isAnonymous) && { color: '#ffffff' }]}>
              {localOnly || !user || user.isAnonymous ? 'Sign In' : 'Sign Out'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* ========================================================================= */}
      {/* 5. DATA & BACKUP SECTION */}
      {/* ========================================================================= */}
      <View style={styles.sectionWrap}>
        <Text style={[styles.sectionHeading, { color: theme.text }]}>Data & Backup</Text>
        <View style={[styles.menuCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          {/* Backup & Restore */}
          <TouchableOpacity style={styles.menuRow} onPress={() => setActiveSheet('backup')} activeOpacity={0.7}>
            <View style={[styles.menuIconWrap, { backgroundColor: '#ede9fe' }]}>
              <AppIcon name="cloud" size={17} color={theme.primary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={[styles.menuRowTitle, { color: theme.text }]}>Backup & Restore</Text>
              <Text style={[styles.menuRowSub, { color: theme.muted }]}>Export or import JSON data</Text>
            </View>
            <AppIcon name="chevron-right" size={16} color={theme.muted} />
          </TouchableOpacity>

          <View style={[styles.rowDivider, { backgroundColor: theme.borderSoft }]} />

          {/* Quick Export Data */}
          <TouchableOpacity style={styles.menuRow} onPress={buildBackup} activeOpacity={0.7}>
            <View style={[styles.menuIconWrap, { backgroundColor: '#ede9fe' }]}>
              <AppIcon name="download" size={17} color={theme.primary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={[styles.menuRowTitle, { color: theme.text }]}>Quick Export</Text>
              <Text style={[styles.menuRowSub, { color: theme.muted }]}>Share or save a full JSON backup</Text>
            </View>
            <AppIcon name="chevron-right" size={16} color={theme.muted} />
          </TouchableOpacity>

          <View style={[styles.rowDivider, { backgroundColor: theme.borderSoft }]} />

          {/* Help & Support */}
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() =>
              Alert.alert(
                'Help & Security Info',
                'Your records are saved on this phone and, when you are signed in, synced to your private Firebase account. Only you can read your cloud records. Data on the phone is protected by App Lock, not encrypted, so also keep a screen lock on your phone.',
              )
            }
            activeOpacity={0.7}
          >
            <View style={[styles.menuIconWrap, { backgroundColor: '#ede9fe' }]}>
              <AppIcon name="shield-check" size={17} color={theme.primary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={[styles.menuRowTitle, { color: theme.text }]}>Help & Security Info</Text>
              <Text style={[styles.menuRowSub, { color: theme.muted }]}>Version {appConfig.expo.version}</Text>
            </View>
            <AppIcon name="chevron-right" size={16} color={theme.muted} />
          </TouchableOpacity>
        </View>
      </View>

      {/* ========================================================================= */}
      {/* 6. MODAL SHEETS */}
      {/* ========================================================================= */}

      {/* CATEGORY BUDGETS SHEET */}
      <SettingsSheet title="Category Budgets & Limits" visible={activeSheet === 'budgets'} onClose={() => setActiveSheet(null)}>
        <Text style={[styles.sheetSubtitle, { color: theme.muted, marginBottom: 12 }]}>
          Set maximum spending limits for your monthly categories
        </Text>
        <View style={{ gap: 12 }}>
          {Object.entries(state.budgets).map(([cat, limit]) => {
            const spent = txs.filter(tx => tx.category === cat && tx.type === 'expense').reduce((s, tx) => s + tx.amount, 0);
            const numLimit = numeric(limit);
            const hasLimit = numLimit > 0;
            const pct = hasLimit ? Math.min(100, Math.round((spent / numLimit) * 100)) : 0;

            return (
              <View key={cat} style={[styles.categoryBudgetCard, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
                <View style={styles.catCardHead}>
                  <View style={[styles.catIconBox, { backgroundColor: theme.primarySoft }]}>
                    <AppIcon name="wallet" size={16} color={theme.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.catName, { color: theme.text }]}>{cat}</Text>
                    <Text style={[styles.catSub, { color: theme.muted }]}>
                      {hasLimit
                        ? `${money(spent, state.currency)} spent of ${money(numLimit, state.currency)}`
                        : `${money(spent, state.currency)} spent · no limit set`}
                    </Text>
                  </View>
                  <View style={[styles.catUsageBadge, { backgroundColor: !hasLimit ? theme.surface : pct > 90 ? theme.dangerSoft : pct > 70 ? theme.warningSoft : theme.successSoft }]}>
                    <Text style={[styles.catUsageText, { color: !hasLimit ? theme.muted : pct > 90 ? theme.danger : pct > 70 ? theme.warning : theme.success }]}>
                      {hasLimit ? `${pct}%` : 'No limit'}
                    </Text>
                  </View>
                </View>

                <View style={styles.catTrackWrap}>
                  <View style={[styles.catTrackBg, { backgroundColor: theme.input }]}>
                    <View
                      style={[
                        styles.catTrackFill,
                        {
                          width: `${pct}%`,
                          backgroundColor: pct > 90 ? theme.danger : pct > 70 ? theme.warning : theme.primary,
                        },
                      ]}
                    />
                  </View>
                </View>

                <View style={styles.catInputRow}>
                  <Text style={[styles.catInputLabel, { color: theme.subtle }]}>Monthly Limit (₹):</Text>
                  <TextInput
                    style={[styles.catLimitInput, { color: theme.text, backgroundColor: theme.surface, borderColor: theme.borderSoft }]}
                    value={String(limit || '')}
                    onChangeText={value => patch(current => ({ budgets: { ...current.budgets, [cat]: numeric(value) } }))}
                    placeholder="Not set"
                    placeholderTextColor={theme.muted}
                    keyboardType="decimal-pad"
                    returnKeyType="done"
                    blurOnSubmit
                  />
                </View>
              </View>
            );
          })}
        </View>
      </SettingsSheet>

      {/* SECURITY SHEET */}
      <SettingsSheet title="Security & PIN" visible={activeSheet === 'security'} onClose={() => setActiveSheet(null)}>
        <View style={[styles.menuCard, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
          <View style={styles.menuRow}>
            <View style={[styles.menuIconWrap, { backgroundColor: '#ede9fe' }]}>
              <AppIcon name="lock" size={17} color={theme.primary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={[styles.menuRowTitle, { color: theme.text }]}>App Lock (PIN Protection)</Text>
              <Text style={[styles.menuRowSub, { color: theme.muted }]}>Ask for your 4-digit PIN when the app opens</Text>
            </View>
            <Switch
              value={pinEnabled}
              onValueChange={val => setPinSetupMode(val ? 'create' : 'disable')}
              trackColor={{ false: '#e2e8f0', true: theme.primary }}
              thumbColor="#ffffff"
              accessibilityLabel="App lock"
            />
          </View>

          {pinEnabled && (
            <>
              <View style={[styles.rowDivider, { backgroundColor: theme.borderSoft }]} />
              {state.pinNeedsUpdate ? (
                <Text style={[styles.menuRowSub, { color: theme.danger, paddingHorizontal: 14, paddingTop: 12 }]}>
                  Your PIN is the old default or easy to guess. Change it to keep the app locked.
                </Text>
              ) : null}
              <TouchableOpacity style={styles.menuRow} onPress={() => setPinSetupMode('change')} activeOpacity={0.7} accessibilityRole="button">
                <View style={[styles.menuIconWrap, { backgroundColor: '#ede9fe' }]}>
                  <AppIcon name="lock" size={17} color={theme.primary} />
                </View>
                <View style={styles.menuTextCol}>
                  <Text style={[styles.menuRowTitle, { color: theme.text }]}>Change PIN</Text>
                  <Text style={[styles.menuRowSub, { color: theme.muted }]}>Needs your current PIN</Text>
                </View>
                <AppIcon name="chevron-right" size={16} color={theme.muted} />
              </TouchableOpacity>
            </>
          )}

          <View style={[styles.rowDivider, { backgroundColor: theme.borderSoft }]} />

          <View style={styles.menuRow}>
            <View style={[styles.menuIconWrap, { backgroundColor: '#ede9fe' }]}>
              <AppIcon name="shield-check" size={17} color={theme.primary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={[styles.menuRowTitle, { color: theme.text }]}>Fingerprint / Biometric ID</Text>
              <Text style={[styles.menuRowSub, { color: theme.muted }]}>
                {pinEnabled ? 'Unlock with your fingerprint or face' : 'Turn on App Lock first'}
              </Text>
            </View>
            <Switch
              value={pinEnabled && biometricEnabled}
              disabled={!pinEnabled}
              onValueChange={val => patch({ biometricEnabled: val })}
              trackColor={{ false: '#e2e8f0', true: theme.primary }}
              thumbColor="#ffffff"
            />
          </View>
        </View>

        <View style={[styles.securityFooterBanner, { backgroundColor: '#ede9fe', marginTop: 14 }]}>
          <AppIcon name="shield-check" size={20} color={theme.primary} />
          <Text style={[styles.securityFooterText, { color: theme.primary }]}>
            App Lock keeps others out of the app on this phone. Your PIN is never included in backups or synced.
          </Text>
        </View>
        <PinSetupModal
          visible={pinSetupMode !== null}
          mode={pinSetupMode || 'create'}
          storedPin={state.securityPin}
          onCancel={() => setPinSetupMode(null)}
          onComplete={pinHash => {
            setAppLockPin(pinHash);
            setPinSetupMode(null);
          }}
        />
      </SettingsSheet>

      {/* APPEARANCE SHEET */}
      <SettingsSheet title="Themes & Appearance" visible={activeSheet === 'appearance'} onClose={() => setActiveSheet(null)}>
        <Text style={[styles.sheetSectionTitle, { color: theme.text }]}>Choose Theme</Text>
        <Text style={[styles.sheetSubtitle, { color: theme.muted }]}>Select your preferred color theme</Text>

        <View style={styles.themeGrid2x2}>
          {themeList.map(t => {
            const isSelected = (state.theme || 'light') === t.id;
            return (
              <TouchableOpacity
                key={t.id}
                onPress={() => patch({ theme: t.id })}
                style={[
                  styles.themeCardBox,
                  {
                    backgroundColor: t.previewBg,
                    borderColor: isSelected ? theme.primary : '#e2e8f0',
                    borderWidth: isSelected ? 2.5 : 1,
                  },
                ]}
                activeOpacity={0.85}
              >
                <View style={[styles.themeMiniBanner, { backgroundColor: t.heroColor }]}>
                  <View style={styles.themeMiniPill} />
                  <View style={styles.themeMiniPillSmall} />
                </View>

                <View style={styles.themeCardFooter}>
                  <Text style={[styles.themeLabelText, { color: t.textColor }]}>{t.label}</Text>
                  {isSelected && (
                    <View style={[styles.themeSelectedCircle, { backgroundColor: theme.primary }]}>
                      <AppIcon name="check" size={11} color="#ffffff" />
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={[styles.menuCard, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, marginTop: 16 }]}>
          <View style={styles.menuRow}>
            <View style={styles.menuTextCol}>
              <Text style={[styles.menuRowTitle, { color: theme.text }]}>Compact Mode</Text>
              <Text style={[styles.menuRowSub, { color: theme.muted }]}>More content in less space</Text>
            </View>
            <Switch
              value={Boolean(state.compactMode)}
              onValueChange={val => patch({ compactMode: val })}
              trackColor={{ false: '#e2e8f0', true: theme.primary }}
              thumbColor="#ffffff"
            />
          </View>
        </View>
      </SettingsSheet>

      {/* BACKUP SHEET */}
      <SettingsSheet title="Backup & Restore" visible={activeSheet === 'backup'} onClose={() => setActiveSheet(null)}>
        <Text style={[styles.sheetSubtitle, { color: theme.muted, marginBottom: 12 }]}>
          Export your records as a backup file or restore one. Backups are plain text, so keep them private. Your PIN and API key are not included.
        </Text>
        <View style={{ gap: 14 }}>
          {/* Groq API Key Input */}
          <View style={[styles.securityCard, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, gap: 8 }]}>
            <Text style={[styles.secTitle, { color: theme.text }]}>Groq Voice AI Key</Text>
            <Text style={[styles.secSub, { color: theme.muted }]}>Power your smart voice speech-to-text recording with your Groq API key.</Text>
            <TextInput
              style={[styles.backupOutput, { color: theme.text, backgroundColor: theme.surface, borderColor: theme.borderSoft, minHeight: 40 }]}
              value={state.groqKey}
              onChangeText={v => patch({ groqKey: v })}
              placeholder="Paste Groq API key (gsk_...)"
              placeholderTextColor={theme.muted}
              secureTextEntry
            />
          </View>

          <View style={[styles.securityCard, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, gap: 8 }]}>
            <Text style={[styles.secTitle, { color: theme.text }]}>Export Data</Text>
            <Text style={[styles.secSub, { color: theme.muted }]}>Generate a JSON backup string containing all transactions, budgets, loans, and settings.</Text>
            <TouchableOpacity onPress={buildBackup} style={[styles.backupBtn, { backgroundColor: theme.primary }]} activeOpacity={0.85}>
              <AppIcon name="download" size={15} color="#ffffff" />
              <Text style={styles.backupBtnText}>Generate & Copy Backup</Text>
            </TouchableOpacity>
            {backupText.length > 0 && (
              <TextInput
                style={[styles.backupOutput, { color: theme.text, backgroundColor: theme.surface, borderColor: theme.borderSoft }]}
                value={backupText}
                multiline
                editable={false}
                numberOfLines={4}
              />
            )}
          </View>

          <View style={[styles.securityCard, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, gap: 8 }]}>
            <Text style={[styles.secTitle, { color: theme.text }]}>Import / Restore Data</Text>
            <Text style={[styles.secSub, { color: theme.muted }]}>Paste a valid Daily Hisab backup JSON string below to restore your ledger records.</Text>
            <TextInput
              style={[styles.backupOutput, { color: theme.text, backgroundColor: theme.surface, borderColor: theme.borderSoft, minHeight: 80 }]}
              value={importText}
              onChangeText={setImportText}
              placeholder="Paste JSON backup text here..."
              placeholderTextColor={theme.muted}
              multiline
            />
            <TouchableOpacity onPress={importBackup} style={[styles.backupBtn, { backgroundColor: theme.success }]} activeOpacity={0.85}>
              <AppIcon name="upload" size={15} color="#ffffff" />
              <Text style={styles.backupBtnText}>Restore From JSON</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SettingsSheet>
    </View>
  );
});

function SettingsSheet({
  title,
  visible,
  onClose,
  children,
}: {
  title: string;
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const theme = useAppTheme();
  const sheetBottomPadding = useSheetBottomPadding();
  return (
    <Modal visible={visible} transparent statusBarTranslucent navigationBarTranslucent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior="padding"
        style={styles.sheetRoot}
      >
        <Pressable style={styles.sheetBackdrop} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: sheetBottomPadding, backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={[styles.sheetHandle, { backgroundColor: theme.border }]} />
          <View style={styles.sheetHead}>
            <Text style={[styles.sheetTitle, { color: theme.text }]}>{title}</Text>
            <TouchableOpacity onPress={onClose} style={styles.sheetCloseBtn} activeOpacity={0.8}>
              <AppIcon name="close" size={14} color={theme.text} />
            </TouchableOpacity>
          </View>
          <ScrollView
            style={{ flexShrink: 1 }}
            contentContainerStyle={[styles.sheetContent, { paddingBottom: 36 }]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
