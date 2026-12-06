import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from '../components/KeyboardAvoidingView';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppThemeProvider, getAppTheme } from '../theme/appTheme';
import { BottomTabItem, Tab } from '../types';
import { HisabAppContextType, useHisabApp } from './HisabAppContext';

import { ScreenSkeleton } from '../components/SkeletonLoader';
import { DashboardScreen } from '../screens/DashboardScreen';
import { HisabScreen } from '../screens/HisabScreen';
import { LoansScreen } from '../screens/LoansScreen';
import { InvestmentsScreen } from '../screens/InvestmentsScreen';
import { SalaryScreen } from '../screens/SalaryScreen';
import { DebtsScreen } from '../screens/DebtsScreen';
import { PlannerScreen } from '../screens/PlannerScreen';
import { BudgetsScreen } from '../screens/BudgetsScreen';
import { NotificationsScreen } from '../screens/NotificationsScreen';

import { VoiceAssistantModal } from '../components/VoiceAssistantModal';
import { PhonePePaymentModal } from '../components/PhonePePaymentModal';
import { ActionLoader } from '../components/ActionLoader';
import { TopHeader } from '../components/TopHeader';
import { AppDrawer } from '../components/AppDrawer';
import { ProfileModal } from '../components/ProfileModal';
import { BottomTabBar } from '../components/BottomTabBar';
import { PageTransition } from '../components/PageTransition';
import { Freeze } from 'react-freeze';

const bottomTabs: BottomTabItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: '📊' },
  { id: 'hisab', label: 'Hisab', icon: '📝' },
  { id: 'voice', label: 'Voice AI', icon: '🎙️' },
  { id: 'debts', label: 'Udhar', icon: '🤝' },
  { id: 'budgets', label: 'Settings', icon: '⚙️' },
];

const routeByTab: Record<Tab, string> = {
  dashboard: 'dashboard',
  hisab: 'hisab',
  loans: 'loans',
  invest: 'invest',
  salary: 'salary',
  debts: 'debts',
  planner: 'planner',
  budgets: 'budgets',
  notifications: 'notifications',
};

function renderHisabTabScreen(app: HisabAppContextType, tab: Tab, openHisabTab: () => void) {
  // Placeholders instead of zeros while this account's records are still arriving from the cloud.
  const nothingCachedYet = !app.state.transactions.length && !app.state.loans.length;
  if (!app.loaded || (app.dataSettling && nothingCachedYet)) {
    return <ScreenSkeleton tab={tab} />;
  }
  switch (tab) {
    case 'dashboard':
      return (
        <DashboardScreen
          pendingBackupCount={app.pendingBackupCount}
          onBackUpNow={app.backUpNow}
          state={app.state}
          currentMonth={app.currentMonth}
          metrics={app.metrics}
          ledger={app.ledger}
          categories={app.categories}
          quickText={app.quickText}
          setQuickText={app.setQuickText}
          isRecording={app.isRecording}
          isTranscribing={app.isTranscribing}
          saveSmartEntry={app.saveSmartEntry}
          startRecording={app.startRecording}
          stopRecording={app.stopRecording}
          shiftMonth={app.shiftMonth}
          setMonth={app.setMonth}
          removeTransaction={app.removeTransaction}
          editTransaction={app.editTransaction}
          insights={app.monthlyInsights}
          onOpenTab={app.openTab}
          onSelectCategory={app.openCategoryInHisab}
          onSelectDay={app.openDayInHisab}
          onAddTransaction={openHisabTab}
        />
      );
    case 'hisab':
      return (
        <HisabScreen
          state={app.state}
          txs={app.txs}
          currentMonth={app.currentMonth}
          shiftMonth={app.shiftMonth}
          setMonth={app.setMonth}
          quickText={app.quickText}
          setQuickText={app.setQuickText}
          form={app.form}
          setForm={app.setForm}
          manual={app.manual}
          setManual={app.setManual}
          categories={app.categories}
          paymentMethods={app.paymentMethods}
          isRecording={app.isRecording}
          isTranscribing={app.isTranscribing}
          categoryFilter={app.categoryFilter}
          typeFilter={app.typeFilter}
          dateFilter={app.dateFilter}
          filterTrigger={app.filterTrigger}
          onSelectCategory={app.openCategoryInHisab}
          saveSmartEntry={app.saveSmartEntry}
          startRecording={app.startRecording}
          stopRecording={app.stopRecording}
          saveManual={app.saveManual}
          editTransaction={app.editTransaction}
          cancelManualEdit={app.cancelManualEdit}
          removeTransaction={app.removeTransaction}
          parseHisab={app.parseHisab}
        />
      );
    case 'loans':
      return (
        <LoansScreen
          state={app.state}
          form={app.form}
          setForm={app.setForm}
          patch={app.patch}
          addLoan={app.addLoan}
          payEmi={app.payEmi}
          removeLoan={app.removeLoan}
          addFromLine={text => app.addFromLine('loan', text)}
          getCardDues={app.getCardDues}
          recordCardPayment={app.recordCardPayment}
        />
      );
    case 'invest':
      return (
        <InvestmentsScreen
          state={app.state}
          currentMonth={app.currentMonth}
          form={app.form}
          setForm={app.setForm}
          patch={app.patch}
          addInvestment={app.addInvestment}
          paySip={app.paySip}
          removeInvestment={app.removeInvestment}
          addToBox={app.addToBox}
          takeFromBox={app.takeFromBox}
          addFromLine={text => app.addFromLine('investment', text)}
        />
      );
    case 'salary':
      return (
        <SalaryScreen
          state={app.state}
          currentMonth={app.currentMonth}
          form={app.form}
          setForm={app.setForm}
          numeric={app.numeric}
          addSalary={app.addSalary}
          creditSalary={app.creditSalary}
          removeSalary={app.removeSalary}
          updateSalary={app.updateSalary}
          addFromLine={text => app.addFromLine('salary', text)}
        />
      );
    case 'debts':
      return (
        <DebtsScreen
          state={app.state}
          form={app.form}
          setForm={app.setForm}
          addDebt={app.addDebt}
          settleDebt={app.settleDebt}
          updateDebt={app.updateDebt}
          removeDebtPayment={app.removeDebtPayment}
          removeDebt={app.removeDebt}
          addFromLine={text => app.addFromLine('debt', text)}
        />
      );
    case 'planner':
      return (
        <PlannerScreen
          state={app.state}
          currentMonth={app.currentMonth}
          form={app.form}
          setForm={app.setForm}
          shiftMonth={app.shiftMonth}
          generateRecurringForMonth={app.generateRecurringForMonth}
          addRecurring={app.addRecurring}
          toggleRecurring={app.toggleRecurring}
          removeRecurring={app.removeRecurring}
          toggleRecurringAutoAdd={app.toggleRecurringAutoAdd}
          getCreditCardSpend={app.getCreditCardSpend}
          insights={app.monthlyInsights}
          events={app.billCalendarEvents}
          addCreditCard={app.addCreditCard}
          removeCreditCard={app.removeCreditCard}
          recordCardPayment={app.recordCardPayment}
          getCardDues={app.getCardDues}
          addGoal={app.addGoal}
          removeGoal={app.removeGoal}
          contributeGoal={app.contributeGoal}
          addSplitExpense={app.addSplitExpense}
          patch={app.patch}
        />
      );
    case 'budgets':
      return (
        <BudgetsScreen
          state={app.state}
          setState={app.setState}
          defaultState={app.defaultState}
          txs={app.txs}
          form={app.form}
          setForm={app.setForm}
          localOnly={app.localOnly}
          user={app.user}
          syncStatus={app.syncStatus}
          backupText={app.backupText}
          setBackupText={app.setBackupText}
          importText={app.importText}
          setImportText={app.setImportText}
          numeric={app.numeric}
          patch={app.patch}
          addCreditCard={app.addCreditCard}
          removeCreditCard={app.removeCreditCard}
          recordCardPayment={app.recordCardPayment}
          getCreditCardSpend={app.getCreditCardSpend}
          addGoal={app.addGoal}
          removeGoal={app.removeGoal}
          contributeGoal={app.contributeGoal}
          buildBackup={app.buildBackup}
          importBackup={app.importBackup}
          onOpenAuth={app.openAuth}
          logoutUser={app.logoutUser}
        />
      );
    case 'notifications':
      return (
        <NotificationsScreen
          state={app.state}
          syncStatus={app.syncStatus}
          onOpenTab={app.openTab}
          onUpdateUnreadCount={app.setUnreadNotifCount}
        />
      );
    default:
      return null;
  }
}

type HisabScreenFrameNavigation = {
  navigate: (routeName: string) => void;
  openDrawer?: () => void;
};

/**
 * The context's functions are recreated on every provider render, which defeats React.memo on
 * every screen and modal they are passed to. This returns the same data fields with each
 * function swapped for a stable wrapper that calls the latest version, so a memoized child
 * re-renders only when data it actually receives changes.
 */
function useStableApp(app: HisabAppContextType): HisabAppContextType {
  const latest = useRef(app);
  latest.current = app;
  const wrappers = useRef(new Map<string, (...args: unknown[]) => unknown>());
  const out = {} as Record<string, unknown>;
  for (const key of Object.keys(app)) {
    const value = (app as Record<string, unknown>)[key];
    if (typeof value === 'function') {
      let wrapper = wrappers.current.get(key);
      if (!wrapper) {
        wrapper = (...args: unknown[]) => ((latest.current as Record<string, any>)[key] as (...a: unknown[]) => unknown)(...args);
        wrappers.current.set(key, wrapper);
      }
      out[key] = wrapper;
    } else {
      out[key] = value;
    }
  }
  return out as HisabAppContextType;
}

export function HisabScreenFrame({ navigation, tab }: { navigation: HisabScreenFrameNavigation; tab: Tab }) {
  const app = useStableApp(useHisabApp());
  const theme = getAppTheme(app.theme);
  const insets = useSafeAreaInsets();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const mainScrollRef = useRef<ScrollView>(null);
  // Pages stay mounted after their first visit (hidden and frozen while away), so going back to
  // one is instant instead of building it again from scratch.
  const [visited, setVisited] = useState<Tab[]>([tab]);
  if (!visited.includes(tab)) setVisited([...visited, tab]);

  useEffect(() => {
    mainScrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [tab]);

  const openDrawer = useCallback(() => setDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  const openProfile = useCallback(() => setProfileOpen(true), []);
  const closeProfile = useCallback(() => setProfileOpen(false), []);
  const openNotifications = useCallback(() => {
    app.openTab('notifications');
  }, [app.openTab]);

  const handleBack = useCallback(() => {
    if (tab === 'dashboard') return;
    app.openTab('dashboard');
  }, [app.openTab, tab]);

  const openBottomTab = useCallback((nextTab: Tab) => {
    if (nextTab === tab) return;
    app.openTab(nextTab);
  }, [app.openTab, tab]);

  const openDrawerTab = useCallback((nextTab: Tab) => {
    closeDrawer();
    if (nextTab === tab) return;
    app.openTab(nextTab);
  }, [app.openTab, closeDrawer, tab]);

  // On Android the tap that closes the payment sheet can land on the mic button beneath it as
  // the sheet disappears; ignore mic presses right after the sheet closes.
  const paySheetClosedAtRef = useRef(0);
  const paySheetWasOpenRef = useRef(false);
  useEffect(() => {
    if (paySheetWasOpenRef.current && !app.phonePeModalOpen) paySheetClosedAtRef.current = Date.now();
    paySheetWasOpenRef.current = app.phonePeModalOpen;
  }, [app.phonePeModalOpen]);

  const { resetVoiceState, setVoiceModalOpen, setPhonePeModalOpen, addTransactions, logoutUser } = app;
  const handleVoiceAction = useCallback(() => {
    if (Date.now() - paySheetClosedAtRef.current < 700) return;
    resetVoiceState();
    setVoiceModalOpen(true);
  }, [resetVoiceState, setVoiceModalOpen]);
  const closeVoiceModal = useCallback(() => {
    setVoiceModalOpen(false);
    resetVoiceState();
  }, [resetVoiceState, setVoiceModalOpen]);
  const { openTab } = app;
  const openHisabTab = useCallback(() => openTab('hisab'), [openTab]);
  const openPhonePe = useCallback(() => setPhonePeModalOpen(true), [setPhonePeModalOpen]);
  const closePhonePe = useCallback(() => setPhonePeModalOpen(false), [setPhonePeModalOpen]);
  const savePaidTransaction = useCallback(
    (tx: Parameters<typeof addTransactions>[0][number], toastMsg?: string) => addTransactions([tx], toastMsg),
    [addTransactions],
  );
  const signOutFromProfile = useCallback(() => {
    closeProfile();
    logoutUser();
  }, [closeProfile, logoutUser]);

  if (app.shouldShowAuthGate) {
    return (
      <AppThemeProvider themeName={app.theme}>
        {app.renderAuthGate()}
      </AppThemeProvider>
    );
  }

  return (
    <AppThemeProvider themeName={app.theme}>
      <KeyboardAvoidingView
        behavior="padding"
        style={[styles.app, { backgroundColor: theme.bg }]}
      >
        <StatusBar style={theme.dark ? 'light' : 'dark'} />
        <VoiceAssistantModal
          visible={app.voiceModalOpen}
          isRecording={app.isRecording}
          isTranscribing={app.isTranscribing}
          recordingDuration={app.recordingDuration}
          transcribedText={app.transcribedText}
          parsedEntries={app.voiceParsedEntries}
          currency={app.currency}
          onClose={closeVoiceModal}
          onToggleRecording={app.toggleVoiceEntry}
          onConfirmEntries={app.confirmVoiceEntries}
          onEditInHisab={app.editVoiceInHisab}
          onResetVoice={app.resetVoiceState}
          onSelectSuggestion={app.handleVoiceSuggestion}
        />
        <PhonePePaymentModal
          visible={app.phonePeModalOpen}
          onClose={closePhonePe}
          onSaveTransaction={savePaidTransaction}
          categories={app.categories}
          currency={app.currency}
          transactions={app.state.transactions}
        />
        <ActionLoader visible={app.actionLoading.visible} message={app.actionLoading.message} />
        <View style={[styles.headerChrome, { backgroundColor: theme.surface, borderBottomColor: theme.borderSoft, paddingTop: insets.top + 10 }]}>
          <TopHeader
            activeTab={tab}
            modules={app.modules}
            syncStatus={app.syncStatus}
            localOnly={app.localOnly}
            user={app.user}
            isRecording={app.isRecording}
            isRefreshing={app.isRefreshing}
            onOpenDrawer={openDrawer}
            onOpenProfile={openProfile}
            onVoiceToggle={handleVoiceAction}
            onOpenAuth={app.openAuth}
            onNotificationPress={openNotifications}
            unreadNotificationsCount={app.unreadNotifCount}
            onBack={handleBack}
            onQrPress={openPhonePe}
          />
        </View>
        <ScrollView
          ref={mainScrollRef}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom + 142, 156) },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={app.isRefreshing}
              onRefresh={app.onRefresh}
              tintColor={theme.primary}
              colors={[theme.primary]}
            />
          }
        >
          {app.isLocked ? null : (
            <PageTransition pageKey={tab}>
              {(visited.includes(tab) ? visited : [...visited, tab]).map(t => (
                <Freeze key={t} freeze={t !== tab}>
                  <View style={t === tab ? undefined : styles.hiddenPage}>{renderHisabTabScreen(app, t, openHisabTab)}</View>
                </Freeze>
              ))}
            </PageTransition>
          )}
        </ScrollView>
        <AppDrawer
          isOpen={drawerOpen}
          activeTab={tab}
          modules={app.modules}
          localOnly={app.localOnly}
          user={app.user}
          onClose={closeDrawer}
          onOpenTab={openDrawerTab}
          onOpenAuth={app.openAuth}
          onLogout={app.logoutUser}
          onOpenProfile={openProfile}
          onOpenPhonePe={openPhonePe}
        />
        <ProfileModal
          visible={profileOpen}
          user={app.user}
          localOnly={app.localOnly}
          onClose={closeProfile}
          onSignOut={signOutFromProfile}
          onSaveProfile={app.saveProfile}
          onChangePassword={app.changePassword}
        />
        {/* Hidden (not removed) while something covers the screen, so it does not rebuild each time. */}
        <View
          style={app.activeModalOpen || profileOpen || app.voiceModalOpen || app.phonePeModalOpen || drawerOpen ? styles.hiddenPage : StyleSheet.absoluteFill}
          pointerEvents="box-none"
        >
          <BottomTabBar
            activeTab={tab}
            bottomTabs={bottomTabs}
            isRecording={app.isRecording}
            onOpenTab={openBottomTab}
            onActionPress={handleVoiceAction}
          />
        </View>
      </KeyboardAvoidingView>
    </AppThemeProvider>
  );
}

const styles = StyleSheet.create({
  hiddenPage: { display: 'none' },
  app: { flex: 1 },
  headerChrome: {
    borderBottomWidth: 1,
    paddingBottom: 8,
    paddingHorizontal: 0,
    shadowColor: '#0f172a',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
    zIndex: 20,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
});
