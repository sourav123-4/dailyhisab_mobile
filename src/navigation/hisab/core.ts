import AsyncStorage from '@react-native-async-storage/async-storage';
import { RecordingPresets, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { useCallback, useRef, useState } from 'react';
import { canUseCloudSync, deleteFromCloud, saveToCloud } from '../../services/sync';
import { HisabState, Tab, Transaction, TxType } from '../../types';
import { ToastConfig } from '../../components/AppToast';
import { LOCAL_ONLY_KEY, DELETED_IDS_STORAGE_KEY, today, monthNow, defaultState, CloudArrayKey, SyncedItems, emptySyncedItems, syncStateToCloud } from './helpers';

export function useHisabCore() {
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const [state, setState] = useState<HisabState>(defaultState);
  const [loaded, setLoaded] = useState(false);
  // Whose records `state` holds: a Firebase uid, LOCAL_DATA_OWNER, or null when signed out.
  const [dataOwner, setDataOwner] = useState<string | null>(null);
  const dataOwnerRef = useRef<string | null>(null);
  const [isLocked, setIsLocked] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<any>(null);
  // The cached user is restored before Firebase Auth; cloud access waits until Auth confirms the same uid.
  const [firebaseUid, setFirebaseUid] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' });
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [syncStatus, setSyncStatus] = useState<'Local' | 'Syncing' | 'Cloud Synced'>('Local');
  const [localOnly, setLocalOnly] = useState(false);
  const [networkOnline, setNetworkOnline] = useState(true);
  const [currentMonth, setCurrentMonth] = useState(monthNow());
  const [quickText, setQuickText] = useState('');
  const [manual, setManual] = useState({ title: '', amount: '', category: 'Food', type: 'expense' as TxType, paymentMethod: 'UPI', cardId: '', date: today(), notes: '', emiBought: false, emiMonths: '' });
  const [form, setForm] = useState<Record<string, string>>({});
  const [backupText, setBackupText] = useState('');
  const [importText, setImportText] = useState('');
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [phonePeModalOpen, setPhonePeModalOpen] = useState(false);
  const [activeModalOpen, setActiveModalOpenState] = useState(false);
  const setActiveModalOpen = useCallback((open: boolean) => {
    setActiveModalOpenState(prev => (prev === open ? prev : open));
  }, []);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [transcribedText, setTranscribedText] = useState('');
  const [voiceParsedEntries, setVoiceParsedEntries] = useState<Transaction[]>([]);
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(audioRecorder);
  const syncedRef = useRef<SyncedItems>(emptySyncedItems());
  // Collections whose first snapshot has arrived; uploads wait for all of them so a fresh launch
  // compares against what the server holds instead of re-uploading every record.
  const hydratedCollectionsRef = useRef<Set<string>>(new Set());
  const [cloudHydrated, setCloudHydrated] = useState(false);
  const hydratedRef = useRef(false);
  const deletedIdsRef = useRef<Set<string>>(new Set());
  const [toast, setToast] = useState<ToastConfig | null>(null);
  const [actionLoading, setActionLoading] = useState<{ visible: boolean; message: string }>({ visible: false, message: '' });
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [filterTrigger, setFilterTrigger] = useState<number>(0);
  // One day (YYYY-MM-DD) to show on the Hisab page, set from the dashboard's day-by-day chart.
  const [dateFilter, setDateFilter] = useState<string>('');

  const openCategoryInHisab = useCallback((categoryName: string, typeName: string = 'all') => {
    setCategoryFilter(categoryName || 'all');
    setTypeFilter(typeName || 'all');
    setDateFilter('');
    setFilterTrigger(Date.now());
    setActiveTab('hisab');
  }, []);

  /** Opens the Hisab page showing one day's entries, optionally of one type (expense, income…). */
  const openDayInHisab = useCallback((dateISO: string, typeName: string = 'all') => {
    setCategoryFilter('all');
    setTypeFilter(typeName || 'all');
    setDateFilter(dateISO);
    setFilterTrigger(Date.now());
    setActiveTab('hisab');
  }, []);

  const isTabReady = useCallback((_tab: Tab) => {
    return loaded;
  }, [loaded]);

  const showToast = useCallback((config: ToastConfig) => {
    setToast(config);
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const withActionLoader = useCallback((_message: string, action: () => void | Promise<void>, toastOnComplete?: ToastConfig) => {
    try {
      const result = action();
      if (result instanceof Promise) {
        result
          .then(() => {
            if (toastOnComplete) {
              showToast(toastOnComplete);
            }
          })
          .catch((err) => {
            console.warn('ActionLoader async error:', err);
          });
      } else {
        if (toastOnComplete) {
          showToast(toastOnComplete);
        }
      }
    } catch (err) {
      console.warn('ActionLoader error:', err);
    }
  }, [showToast]);

  const markIdDeleted = useCallback((collectionName: CloudArrayKey, id: string) => {
    if (!id) return;
    deletedIdsRef.current.add(id);
    syncedRef.current.items[collectionName].delete(id);
    const trimmed = Array.from(deletedIdsRef.current).slice(-1000);
    AsyncStorage.setItem(DELETED_IDS_STORAGE_KEY, JSON.stringify(trimmed)).catch(() => undefined);

    if (canUseCloudSync() && !localOnly && networkOnline && user && !user.isAnonymous && dataOwnerRef.current === user.uid) {
      deleteFromCloud(collectionName, id).catch(() => undefined);
    }
  }, [localOnly, networkOnline, user]);

  const syncItemToCloud = useCallback((collectionName: CloudArrayKey, item: { id: string; [key: string]: any }) => {
    if (!item?.id) return;
    deletedIdsRef.current.delete(item.id);
    if (canUseCloudSync() && !localOnly && networkOnline && user && !user.isAnonymous && dataOwnerRef.current === user.uid) {
      saveToCloud(collectionName, item.id, item).catch(err => console.warn('Cloud save failed:', collectionName, err?.code || err?.message || err));
    }
  }, [localOnly, networkOnline, user]);

  // Cloud data arrives through live listeners, so pull-to-refresh only flushes local edits and
  // reports where things stand; it never reloads storage over newer in-memory state.
  const onRefresh = useCallback(async () => {
    const signedIn = !localOnly && user && !user.isAnonymous;
    if (!signedIn) {
      showToast({ title: 'Saved on this phone', message: 'Sign in to back up and sync your records.', type: 'info' });
      return;
    }
    if (!networkOnline) {
      showToast({ title: "You're offline", message: 'Changes are saved and will sync when you reconnect.', type: 'info' });
      return;
    }
    setIsRefreshing(true);
    try {
      if (canUseCloudSync() && cloudHydrated) {
        setSyncStatus('Syncing');
        await syncStateToCloud(state, syncedRef.current, deletedIdsRef.current);
      }
      setSyncStatus('Cloud Synced');
      showToast({ title: 'Up to date', message: 'Your records sync automatically.', type: 'success' });
    } catch {
      setSyncStatus('Local');
      showToast({ title: 'Sync paused', message: 'Changes are saved on this phone and will retry automatically.', type: 'warning' });
    } finally {
      setIsRefreshing(false);
    }
  }, [localOnly, networkOnline, user, state, cloudHydrated, showToast]);

  const handleSetLocalOnly = useCallback((val: boolean) => {
    setLocalOnly(val);
    if (val) {
      AsyncStorage.setItem(LOCAL_ONLY_KEY, 'true').catch(() => undefined);
    } else {
      AsyncStorage.removeItem(LOCAL_ONLY_KEY).catch(() => undefined);
    }
  }, []);

  return { activeTab, setActiveTab, state, setState, loaded, setLoaded, dataOwner, setDataOwner, dataOwnerRef, isLocked, setIsLocked, authReady, setAuthReady, user, setUser, firebaseUid, setFirebaseUid, authMode, setAuthMode, authForm, setAuthForm, authBusy, setAuthBusy, authError, setAuthError, syncStatus, setSyncStatus, localOnly, setLocalOnly, networkOnline, setNetworkOnline, currentMonth, setCurrentMonth, quickText, setQuickText, manual, setManual, form, setForm, backupText, setBackupText, importText, setImportText, isTranscribing, setIsTranscribing, voiceModalOpen, setVoiceModalOpen, phonePeModalOpen, setPhonePeModalOpen, activeModalOpen, setActiveModalOpenState, setActiveModalOpen, recordingDuration, setRecordingDuration, transcribedText, setTranscribedText, voiceParsedEntries, setVoiceParsedEntries, recordingTimerRef, audioRecorder, recorderState, syncedRef, hydratedCollectionsRef, cloudHydrated, setCloudHydrated, hydratedRef, deletedIdsRef, toast, setToast, actionLoading, setActionLoading, isRefreshing, setIsRefreshing, unreadNotifCount, setUnreadNotifCount, categoryFilter, setCategoryFilter, typeFilter, setTypeFilter, filterTrigger, setFilterTrigger, dateFilter, setDateFilter, openCategoryInHisab, openDayInHisab, isTabReady, showToast, dismissToast, withActionLoader, markIdDeleted, syncItemToCloud, onRefresh, handleSetLocalOnly };
}
