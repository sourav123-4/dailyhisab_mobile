import React, { createContext, ReactNode, useContext, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { AppToast } from '../components/AppToast';
import { categories, paymentMethods, modules, numeric, defaultState, parseHisab } from './hisab/helpers';
import type { HisabAppContextType } from './hisab/contextType';
import type { Hisab } from './hisab/hisab';
import { useHisabCore } from './hisab/core';
import { useHisabCloud } from './hisab/cloud';
import { useHisabDerived } from './hisab/derived';
import { useHisabEntries } from './hisab/entries';
import { useHisabRecords } from './hisab/records';
import { useHisabLinking } from './hisab/linking';
import { useHisabPlanner } from './hisab/planner';
import { useHisabAuth } from './hisab/auth';
import { useHisabEffects } from './hisab/effects';

export type { HisabAppContextType } from './hisab/contextType';
export type { DebtEdit } from './hisab/helpers';

type HisabAppContextValue = HisabAppContextType;

const HisabAppContext = createContext<HisabAppContextValue | null>(null);

/**
 * Re-renders on EVERY change to Hisab state. Use only where most of the state is needed
 * (the screen frame). Everywhere else prefer useHisabSelector / useHisabAction, which only
 * re-render when the picked value changes — that is what keeps the app fast.
 */
export function useHisabApp() {
  const context = useContext(HisabAppContext);
  if (!context) {
    throw new Error('useHisabApp must be used inside HisabAppProvider');
  }
  return context;
}

type HisabStore = {
  get: () => HisabAppContextValue;
  subscribe: (listener: () => void) => () => void;
};

/** Stable for the provider's lifetime, so reading it never re-renders anything by itself. */
const HisabStoreContext = createContext<HisabStore | null>(null);

function useHisabStore() {
  const store = useContext(HisabStoreContext);
  if (!store) throw new Error('Hisab hooks must be used inside HisabAppProvider');
  return store;
}

/**
 * Subscribes to one slice of the app state; the component re-renders only when that slice
 * changes (by ===). Return primitives or existing objects, never a new object/array literal.
 */
export function useHisabSelector<T>(selector: (app: HisabAppContextType) => T): T {
  const store = useHisabStore();
  return useSyncExternalStore(store.subscribe, () => selector(store.get()));
}

type ActionKey = Extract<{
  [K in keyof HisabAppContextType]-?: NonNullable<HisabAppContextType[K]> extends (...args: any[]) => any ? K : never;
}[keyof HisabAppContextType], keyof HisabAppContextType>;

/**
 * A stable function that always calls the latest version of an action from the provider.
 * Never causes a re-render, so components that only need actions stay still while data changes.
 */
export function useHisabAction<K extends ActionKey>(key: K): HisabAppContextType[K] {
  const store = useHisabStore();
  return useMemo(
    () => ((...args: unknown[]) => (store.get()[key] as unknown as (...a: unknown[]) => unknown)(...args)) as HisabAppContextType[K],
    [store, key],
  );
}

export function HisabAppProvider({ children }: { children: ReactNode }) {
  // One object for the provider's lifetime; each part adds its values to it in order every render.
  const [h] = useState(() => ({}) as Hisab);
  Object.assign(h, useHisabCore());
  Object.assign(h, useHisabCloud(h));
  Object.assign(h, useHisabDerived(h));
  Object.assign(h, useHisabEntries(h));
  Object.assign(h, useHisabRecords(h));
  Object.assign(h, useHisabLinking(h));
  Object.assign(h, useHisabPlanner(h));
  Object.assign(h, useHisabAuth(h));
  Object.assign(h, useHisabEffects(h));
  const { actionLoading, activeModalOpen, activeTab, addCreditCard, addDebt, addFromLine, addGoal, addInvestment, addLoan, addRecurring, addSalary, addSplitExpense, addToBox, addTransactions, authBusy, authError, authForm, authMode, authReady, backUpNow, backupText, billCalendarEvents, buildBackup, cancelManualEdit, categoryFilter, cloudOwnerReady, confirmVoiceEntries, contributeGoal, creditSalary, currentMonth, dataOwner, dataSettling, dateFilter, dismissToast, editTransaction, editVoiceInHisab, eraseLocalDataAndSignOut, filterTrigger, form, generateRecurringForMonth, getCardDues, getCreditCardSpend, getThemeBg, handleLogout, handlePasswordChangeFromProfile, handleSaveProfile, handleVoiceSuggestion, importBackup, importText, isLocked, isRefreshing, isTabReady, isTranscribing, ledger, loaded, localOnly, lock, manual, metrics, monthlyInsights, networkOnline, onRefresh, openAuth, openCategoryInHisab, openDayInHisab, openTab, patch, patchState, payEmi, paySip, pendingBackupCount, phonePeModalOpen, quickText, recordCardPayment, recorderState, recordingDuration, removeCreditCard, removeDebt, removeDebtPayment, removeGoal, removeInvestment, removeLoan, removeRecurring, removeSalary, removeTransaction, renderAuthGate, resetAppLockAfterVerification, resetVoiceState, saveManual, saveSmartEntry, setActiveModalOpen, setAppLockPin, setBackupText, setCategoryFilter, setCurrentTab, setForm, setImportText, setManual, setMonth, setPhonePeModalOpen, setQuickText, setState, setTypeFilter, setUnreadNotifCount, setVoiceModalOpen, settleDebt, shiftMonth, shouldShowAuthGate, showToast, startRecording, state, stopRecording, syncStatus, takeFromBox, toast, toggleRecurring, toggleRecurringAutoAdd, toggleVoiceEntry, transcribedText, txs, typeFilter, unlock, unreadNotifCount, updateDebt, updateSalary, upgradePinHash, user, voiceModalOpen, voiceParsedEntries, withActionLoader } = h;

  const contextValue = useMemo<HisabAppContextValue>(() => ({
    activeTab,
    modules,
    syncStatus,
    localOnly,
    networkOnline,
    user,
    theme: state.theme,
    currency: state.currency,
    isLocked,
    securityPin: state.securityPin,
    biometricEnabled: state.biometricEnabled,
    isRecording: recorderState.isRecording,
    isTranscribing,
    recordingDuration,
    transcribedText,
    voiceParsedEntries,
    voiceModalOpen,
    setVoiceModalOpen,
    phonePeModalOpen,
    setPhonePeModalOpen,
    activeModalOpen,
    setActiveModalOpen,
    confirmVoiceEntries,
    editVoiceInHisab,
    resetVoiceState,
    startRecording,
    stopRecording,
    authReady,
    shouldShowAuthGate,
    renderAuthGate,
    openTab,
    setCurrentTab,
    openAuth,
    toggleVoiceEntry,
    handleVoiceSuggestion,
    unlock,
    lock,
    setAppLockPin,
    upgradePinHash,
    resetAppLockAfterVerification,
    eraseLocalDataAndSignOut,
    pinEnabled: state.pinEnabled,
    pinNeedsUpdate: state.pinNeedsUpdate,
    patchState,
    getThemeBg,
    logoutUser: handleLogout,
    pendingBackupCount,
    backUpNow,
    saveProfile: handleSaveProfile,
    changePassword: handlePasswordChangeFromProfile,
    toast,
    showToast,
    dismissToast,
    actionLoading,
    withActionLoader,
    isRefreshing,
    onRefresh,
    loaded,
    dataSettling,
    dataOwner,
    cloudOwnerReady,
    isTabReady,
    unreadNotifCount,
    setUnreadNotifCount,
    quickText,
    setQuickText,
    categoryFilter,
    setCategoryFilter,
    openCategoryInHisab,
    typeFilter,
    dateFilter,
    openDayInHisab,
    setTypeFilter,
    filterTrigger,
    // Exposed for tab screens & HisabScreenFrame
    state,
    setState,
    defaultState,
    txs,
    currentMonth,
    metrics,
    ledger,
    categories,
    paymentMethods,
    form,
    setForm,
    manual,
    setManual,
    shiftMonth,
    setMonth,
    removeTransaction,
    addTransactions,
    editTransaction,
    saveManual,
    cancelManualEdit,
    saveSmartEntry,
    parseHisab,
    patch,
    addLoan,
    payEmi,
    removeLoan,
    addInvestment,
    addToBox,
    takeFromBox,
    paySip,
    removeInvestment,
    numeric,
    addSalary,
    creditSalary,
    removeSalary,
    updateSalary,
    addDebt,
    settleDebt,
    updateDebt,
    removeDebtPayment,
    removeDebt,
    addFromLine,
    generateRecurringForMonth,
    addRecurring,
    toggleRecurring,
    removeRecurring,
    toggleRecurringAutoAdd,
    getCreditCardSpend,
    monthlyInsights,
    billCalendarEvents,
    addCreditCard,
    removeCreditCard,
    recordCardPayment,
    getCardDues,
    addGoal,
    removeGoal,
    contributeGoal,
    addSplitExpense,
    backupText,
    setBackupText,
    importText,
    setImportText,
    buildBackup,
    importBackup,
  }), [
    activeTab,
    syncStatus,
    localOnly,
    networkOnline,
    user,
    state,
    isLocked,
    recorderState.isRecording,
    isTranscribing,
    recordingDuration,
    transcribedText,
    voiceParsedEntries,
    voiceModalOpen,
    phonePeModalOpen,
    activeModalOpen,
    confirmVoiceEntries,
    editVoiceInHisab,
    resetVoiceState,
    handleVoiceSuggestion,
    authReady,
    shouldShowAuthGate,
    // renderAuthGate closes over these; without them the login form renders stale values
    authForm,
    authMode,
    authBusy,
    authError,
    setAppLockPin,
    upgradePinHash,
    resetAppLockAfterVerification,
    eraseLocalDataAndSignOut,
    openTab,
    setCurrentTab,
    openAuth,
    toggleVoiceEntry,
    handleLogout,
    handleSaveProfile,
    handlePasswordChangeFromProfile,
    toast,
    showToast,
    dismissToast,
    actionLoading,
    withActionLoader,
    isRefreshing,
    onRefresh,
    loaded,
    dataSettling,
    dataOwner,
    cloudOwnerReady,
    isTabReady,
    unreadNotifCount,
    quickText,
    categoryFilter,
    openCategoryInHisab,
    typeFilter,
    dateFilter,
    openDayInHisab,
    filterTrigger,
    txs,
    currentMonth,
    metrics,
    ledger,
    form,
    manual,
    shiftMonth,
    setMonth,
    removeTransaction,
    addTransactions,
    editTransaction,
    monthlyInsights,
    billCalendarEvents,
    backupText,
    importText,
    pendingBackupCount,
  ]);

  const latestValueRef = useRef(contextValue);
  latestValueRef.current = contextValue;
  const listenersRef = useRef(new Set<() => void>());
  const [store] = useState<HisabStore>(() => ({
    get: () => latestValueRef.current,
    subscribe: listener => {
      listenersRef.current.add(listener);
      return () => listenersRef.current.delete(listener);
    },
  }));
  useLayoutEffect(() => {
    listenersRef.current.forEach(listener => listener());
  }, [contextValue]);

  return (
    <HisabStoreContext.Provider value={store}>
      <HisabAppContext.Provider value={contextValue}>
        {children}
        <AppToast toast={toast} onDismiss={dismissToast} />
      </HisabAppContext.Provider>
    </HisabStoreContext.Provider>
  );
}

