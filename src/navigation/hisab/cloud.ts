import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { GoogleSignin } from '../../services/googleAuth';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { ACTIVE_ENV } from '../../config/active-env';
import { onAuthChange } from '../../services/firebase';
import { canUseCloudSync, deleteFromCloud, saveToCloud, setActiveCloudUid, setCloudNetworkEnabled, subscribeToCloudCollection } from '../../services/sync';
import { HisabState, Transaction } from '../../types';
import { isLoanActive } from '../../utils/loans';
import { normalizeAppLock, shouldRelockAfter } from '../../services/appLock';
import { loadStateSecrets, splitStateSecrets } from '../../services/secureStorage';
import { readState, writeState } from '../../services/stateStore';
import { LOCAL_DATA_OWNER, scopedStorageKey } from '../../services/dataOwner';
import { STORAGE_KEY, oldStorageKey, LOCAL_ONLY_KEY, CACHED_USER_KEY, DELETED_IDS_STORAGE_KEY, whenIdle, defaultState, recategorizeOthers, migrateState, mergeById, haveItemsChanged, isDummyDataItem, removeDummyDataItems, removeDummyDataFromState, CloudArrayKey, PENDING_BACKUP_KEY, cloudArrayCollections, LOCAL_PART_KEYS, budgetsKey, emptySyncedItems, hasUnsyncedChanges, syncStateToCloud, claimLegacyData } from './helpers';
import type { Stage1 } from './hisab';

export function useHisabCloud(h: Stage1) {
  const { cloudHydrated, dataOwner, dataOwnerRef, deletedIdsRef, firebaseUid, handleSetLocalOnly, hydratedCollectionsRef, hydratedRef, loaded, localOnly, networkOnline, setAuthReady, setCloudHydrated, setDataOwner, setFirebaseUid, setIsLocked, setLoaded, setLocalOnly, setNetworkOnline, setState, setSyncStatus, setUnreadNotifCount, setUser, showToast, state, syncedRef, user } = h;
  const readOwnerState = useCallback(async (owner: string) => {
    const [saved, secrets] = await Promise.all([
      readState(scopedStorageKey(STORAGE_KEY, owner), LOCAL_PART_KEYS),
      // The PIN hash and personal API key are kept in the device keystore, not in this plain record.
      loadStateSecrets(owner),
    ]);
    const stored = saved ? { ...saved, ...secrets } : Object.keys(secrets).length ? secrets : null;
    const nextState = normalizeAppLock(removeDummyDataFromState(migrateState(stored)));
    if (deletedIdsRef.current.size > 0) {
      cloudArrayCollections.forEach(([, stateKey]) => {
        if (Array.isArray((nextState as any)[stateKey])) {
          (nextState as any)[stateKey] = (nextState as any)[stateKey].filter(
            (item: any) => !item?.id || !deletedIdsRef.current.has(item.id)
          );
        }
      });
    }
    return nextState;
  }, []);

  useEffect(() => {
    Promise.all([
      AsyncStorage.getItem(STORAGE_KEY),
      AsyncStorage.getItem(oldStorageKey),
      AsyncStorage.getItem(LOCAL_ONLY_KEY),
      AsyncStorage.getItem('dailyhisab.notifications.read.v1'),
      AsyncStorage.getItem('dailyhisab.notifications.dismissed.v1'),
      AsyncStorage.getItem(DELETED_IDS_STORAGE_KEY),
      AsyncStorage.getItem(CACHED_USER_KEY),
    ])
      .then(async ([raw, oldRaw, localOnlyRaw, readRaw, dismissedRaw, deletedRaw, cachedUserRaw]) => {
        let cachedUser: any = null;
        if (cachedUserRaw) {
          try {
            cachedUser = JSON.parse(cachedUserRaw);
            if (cachedUser?.uid) {
              setUser(cachedUser);
              setActiveCloudUid(cachedUser.uid);
            }
          } catch {}
        }
        if (deletedRaw) {
          try {
            const arr = JSON.parse(deletedRaw);
            if (Array.isArray(arr)) {
              deletedIdsRef.current = new Set(arr);
            }
          } catch {}
        }
        const owner: string | null = cachedUser?.uid || (localOnlyRaw === 'true' ? LOCAL_DATA_OWNER : null);
        await claimLegacyData(owner, raw || oldRaw).catch(() => undefined);
        const nextState = owner ? await readOwnerState(owner).catch(() => defaultState) : defaultState;
        dataOwnerRef.current = owner;
        setDataOwner(owner);
        setState(nextState);

        const hasActiveSession = localOnlyRaw === 'true' || !!(cachedUser && cachedUser.uid);
        if (nextState.pinEnabled && hasActiveSession) {
          setIsLocked(true);
        } else {
          setIsLocked(false);
        }
        if (localOnlyRaw === 'true') {
          setLocalOnly(true);
        }

        // Calculate initial dynamic notification count
        try {
          const readIds = readRaw ? JSON.parse(readRaw) : {};
          const dismissedIds = dismissedRaw ? JSON.parse(dismissedRaw) : {};
          let unread = 0;
          (nextState.loans || []).forEach(l => {
            const id = `loan-emi-${l.id}`;
            if (isLoanActive(l) && l.monthlyEmi > 0 && !dismissedIds[id] && !readIds[id]) unread++;
          });
          (nextState.debts || []).forEach(d => {
            const id = `debt-${d.type || 'lent'}-${d.id}`;
            const rem = Number(d.amount || 0) - Number(d.settledAmount || 0);
            if (d.status !== 'settled' && rem > 0 && !dismissedIds[id] && !readIds[id]) unread++;
          });
          setUnreadNotifCount(unread);
        } catch {
          setUnreadNotifCount(0);
        }
      })
      .finally(() => setLoaded(true));
  }, []);

  const asyncStorageTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Saves an account's records, with its secrets split off into secure storage. */
  const writeOwnerState = useCallback(async (owner: string, data: HisabState) => {
    try {
      const plain = await splitStateSecrets(owner, data);
      await writeState(scopedStorageKey(STORAGE_KEY, owner), plain, LOCAL_PART_KEYS);
    } catch {
      // Storage is full or unavailable; the next change retries.
    }
  }, []);

  useEffect(() => {
    if (!loaded || !dataOwner) return;
    if (asyncStorageTimerRef.current) clearTimeout(asyncStorageTimerRef.current);
    asyncStorageTimerRef.current = setTimeout(() => {
      // After touches and animations finish, so saving never competes with a scroll or tap.
      whenIdle(() => writeOwnerState(dataOwner, state));
    }, 400);

    return () => {
      if (asyncStorageTimerRef.current) clearTimeout(asyncStorageTimerRef.current);
    };
  }, [loaded, dataOwner, state]);

  /** Saves the current account's records and loads the next account's (or a blank slate). */
  const switchDataOwner = useCallback(async (owner: string | null) => {
    const previous = dataOwnerRef.current;
    if (previous === owner) return;
    dataOwnerRef.current = owner;
    const current = appStateSnapshotRef.current.state;
    if (previous) {
      await writeOwnerState(previous, current);
    }
    const next = owner
      ? await readOwnerState(owner).catch(() => defaultState)
      : { ...defaultState, theme: current.theme };
    // A newer switch started while this one was reading storage.
    if (dataOwnerRef.current !== owner) return;
    setState(next);
    setDataOwner(owner);
  }, [readOwnerState]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = setTimeout(() => {
      setAuthReady(true);
    }, 3000); // safety fallback only if Firebase hangs
    const unsubscribe = onAuthChange(nextUser => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      setFirebaseUid(nextUser && !nextUser.isAnonymous ? nextUser.uid : null);
      if (nextUser && !nextUser.isAnonymous) {
        setUser(nextUser);
        setActiveCloudUid(nextUser.uid);
        AsyncStorage.setItem(CACHED_USER_KEY, JSON.stringify({
          uid: nextUser.uid,
          email: nextUser.email,
          displayName: nextUser.displayName,
          photoURL: nextUser.photoURL,
          isAnonymous: false,
        })).catch(() => undefined);
        handleSetLocalOnly(false);
      }
      setAuthReady(true);
    });
    return () => {
      if (timer) clearTimeout(timer);
      unsubscribe();
    };
  }, [handleSetLocalOnly]);

  useEffect(() => {
    if (loaded && firebaseUid) switchDataOwner(firebaseUid);
  }, [loaded, firebaseUid, switchDataOwner]);

  // Read through a ref so the AppState listener is registered once instead of on every state change.
  const appStateSnapshotRef = useRef({ state, localOnly, networkOnline, user });
  appStateSnapshotRef.current = { state, localOnly, networkOnline, user };

  useEffect(() => {
    let backgroundedAt = 0;
    const subscription = AppState.addEventListener('change', nextAppState => {
      const { state: latest, localOnly: isLocalOnly, networkOnline: isOnline, user: currentUser } = appStateSnapshotRef.current;
      if (nextAppState === 'background' && !backgroundedAt) backgroundedAt = Date.now();
      // Only a real trip to the background locks; iOS 'inactive' (Control Centre, system prompts) should not.
      if (nextAppState === 'active' && backgroundedAt) {
        const awayMs = Date.now() - backgroundedAt;
        backgroundedAt = 0;
        const hasSession = isLocalOnly || (currentUser && !currentUser.isAnonymous);
        if (latest.pinEnabled && hasSession && shouldRelockAfter(awayMs)) {
          setIsLocked(true);
        }
      } else if (nextAppState === 'background' || nextAppState === 'inactive') {
        if (canUseCloudSync() && hydratedRef.current && !isLocalOnly && isOnline && currentUser && !currentUser.isAnonymous) {
          syncStateToCloud(latest, syncedRef.current, deletedIdsRef.current).catch(() => undefined);
        }
      }
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    GoogleSignin.configure({
      webClientId: ACTIVE_ENV.GOOGLE_WEB_CLIENT_ID,
      iosClientId: ACTIVE_ENV.GOOGLE_IOS_CLIENT_ID,
      offlineAccess: false,
      forceCodeForRefreshToken: false,
      profileImageSize: 160,
    });
  }, []);

  useEffect(() => {
    const isConnectionActive = (c: any) => c.isConnected !== false && c.type !== 'none' && c.type !== 'unknown';

    const updateNetworkStatus = (isOnline: boolean) => {
      setNetworkOnline(isOnline);
      if (!isOnline) {
        setSyncStatus('Local');
      } else {
        setCloudNetworkEnabled(true).catch(() => undefined);
      }
    };

    NetInfo.fetch()
      .then(connection => updateNetworkStatus(isConnectionActive(connection)))
      .catch(() => undefined);

    return NetInfo.addEventListener(connection => {
      updateNetworkStatus(isConnectionActive(connection));
    });
  }, []);

  // Snapshots from the 9 collections arrive separately; applying them in one state update keeps
  // a launch or login to a single re-render instead of one per collection.
  const pendingCloudRef = useRef<{
    arrays: Partial<Record<CloudArrayKey, { items: any[]; fromServer: boolean }>>;
    budgets?: Record<string, number>;
  }>({ arrays: {} });
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flushCloudUpdates = useCallback(() => {
    flushTimerRef.current = null;
    const pending = pendingCloudRef.current;
    pendingCloudRef.current = { arrays: {} };
    // Bookkeeping happens here, outside the state updater, which React may run more than once.
    const removedByKey: Partial<Record<CloudArrayKey, Set<string>>> = {};
    cloudArrayCollections.forEach(([, stateKey]) => {
      const update = pending.arrays[stateKey];
      if (!update) return;
      const known = syncedRef.current.items[stateKey];
      const cloudIds = new Set(update.items.map(item => item?.id));
      // A record this phone saw in the cloud that the server no longer has was deleted on
      // another device. Cached snapshots can be partial, so only the server's word counts.
      if (update.fromServer) {
        const removed = new Set(Array.from(known.keys()).filter(id => !cloudIds.has(id)));
        removed.forEach(id => known.delete(id));
        if (removed.size) removedByKey[stateKey] = removed;
      }
      // Cloud objects are what the server holds, so they count as synced as-is.
      update.items.forEach(item => item?.id && known.set(item.id, item));
    });
    setState(current => {
      let next = current;
      cloudArrayCollections.forEach(([, stateKey]) => {
        const update = pending.arrays[stateKey];
        if (!update) return;
        const removed = removedByKey[stateKey];
        const currentArray: any[] = (next as any)[stateKey] || [];
        const remaining = removed ? currentArray.filter(item => !removed.has(item?.id)) : currentArray;
        const mergedRaw = mergeById(remaining, update.items, deletedIdsRef.current);
        const merged = stateKey === 'transactions' ? recategorizeOthers(mergedRaw as Transaction[]) : mergedRaw;
        if (haveItemsChanged(currentArray, merged)) next = { ...next, [stateKey]: merged };
      });
      if (pending.budgets) next = { ...next, budgets: { ...next.budgets, ...pending.budgets } };
      return next === current ? current : removeDummyDataFromState(next);
    });
    if (pending.budgets) syncedRef.current.budgets = budgetsKey(pending.budgets);
  }, []);

  const queueCloudUpdate = useCallback((apply: (pending: typeof pendingCloudRef.current) => void, collectionName: string) => {
    apply(pendingCloudRef.current);
    hydratedCollectionsRef.current.add(collectionName);
    if (hydratedCollectionsRef.current.size === cloudArrayCollections.length + 1) {
      hydratedRef.current = true;
      setCloudHydrated(true);
    }
    if (!flushTimerRef.current) flushTimerRef.current = setTimeout(flushCloudUpdates, 60);
  }, [flushCloudUpdates]);

  const cloudUid = firebaseUid && user && !user.isAnonymous && firebaseUid === user.uid ? firebaseUid : null;
  // Cloud reads and writes wait until the records on screen belong to the signed-in account.
  const cloudOwnerReady = !!cloudUid && dataOwner === cloudUid;

  // Screens show placeholders instead of zeros until the first cloud snapshot lands; capped so a slow
  // network never hides local data for long.
  const waitingForCloud = loaded && !localOnly && networkOnline && !!cloudUid && !cloudHydrated;
  const [cloudWaitExpired, setCloudWaitExpired] = useState(false);
  useEffect(() => {
    setCloudWaitExpired(false);
    if (!waitingForCloud) return;
    const timer = setTimeout(() => setCloudWaitExpired(true), 6000);
    return () => clearTimeout(timer);
  }, [waitingForCloud]);
  const dataSettling = !loaded || (waitingForCloud && !cloudWaitExpired);

  useEffect(() => {
    // A different (or no) account starts from a clean slate: nothing is known to be in its cloud yet.
    syncedRef.current = emptySyncedItems();
    hydratedCollectionsRef.current = new Set();
    hydratedRef.current = false;
    setCloudHydrated(false);
  }, [cloudUid, dataOwner]);

  useEffect(() => {
    if (!loaded || localOnly || !networkOnline || !cloudOwnerReady) return;
    const unsubscribers = cloudArrayCollections.map(([cloudName, stateKey]) =>
      subscribeToCloudCollection<any>(cloudName, (items, { fromServer }) => {
        // Finish deletes made while offline: markIdDeleted could not reach the cloud at the time.
        items
          .filter(item => item?.id && (isDummyDataItem(item) || deletedIdsRef.current.has(item.id)))
          .forEach(item => deleteFromCloud(cloudName, item.id).catch(() => undefined));
        const cleanItems = removeDummyDataItems(items || []).filter(
          item => !item?.id || !deletedIdsRef.current.has(item.id)
        );
        queueCloudUpdate(pending => { pending.arrays[stateKey] = { items: cleanItems, fromServer }; }, cloudName);
      })
    );
    unsubscribers.push(subscribeToCloudCollection<any>('settings', items => {
      const budgetSettings = items.find(item => item.id === 'budgets' || item.categories);
      queueCloudUpdate(pending => {
        if (budgetSettings?.categories) pending.budgets = budgetSettings.categories;
      }, 'settings');
    }));
    return () => {
      unsubscribers.forEach(unsubscribe => unsubscribe());
      if (flushTimerRef.current) {
        clearTimeout(flushTimerRef.current);
        flushCloudUpdates();
      }
    };
  }, [loaded, localOnly, networkOnline, cloudOwnerReady, queueCloudUpdate, flushCloudUpdates]);

  useEffect(() => {
    if (!loaded || localOnly || !networkOnline || !cloudOwnerReady) {
      if (loaded && !networkOnline) setSyncStatus('Local');
      return;
    }
    if (!canUseCloudSync()) {
      setSyncStatus('Local');
      return;
    }
    if (!cloudHydrated) {
      setSyncStatus('Syncing');
      return;
    }

    const timer = setTimeout(() => {
      if (!hasUnsyncedChanges(state, syncedRef.current)) {
        setSyncStatus('Cloud Synced');
        return;
      }
      setSyncStatus('Syncing');
      syncStateToCloud(state, syncedRef.current, deletedIdsRef.current)
        .then(() => setSyncStatus('Cloud Synced'))
        .catch(() => setSyncStatus('Local'));
    }, 600);

    return () => clearTimeout(timer);
  }, [loaded, localOnly, networkOnline, cloudOwnerReady, cloudHydrated, state]);

  // ---- Backup queue ------------------------------------------------------------------------
  // Every record added or changed on this phone waits in a saved list until the cloud confirms it
  // has that exact version. Uploads start as soon as the cloud can be reached (they do not wait for
  // the cloud copy to finish loading), retry every 20 s, and survive closing the app, so a Wi-Fi
  // that cannot reach Google or a reinstall soon after can no longer lose entries silently.
  const pendingRef = useRef<Map<CloudArrayKey, Set<string>>>(new Map());
  const pendingOwnerRef = useRef<string | null>(null);
  const prevItemsRef = useRef<HisabState | null>(null);
  const flushingRef = useRef(false);
  const pendingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pendingBackupCount, setPendingBackupCount] = useState(0);

  const savePending = useCallback(() => {
    const owner = pendingOwnerRef.current;
    const saved: Record<string, string[]> = {};
    let count = 0;
    pendingRef.current.forEach((ids, key) => {
      if (ids.size) {
        saved[key] = Array.from(ids);
        count += ids.size;
      }
    });
    setPendingBackupCount(count);
    if (owner) AsyncStorage.setItem(`${PENDING_BACKUP_KEY}:${owner}`, JSON.stringify(saved)).catch(() => undefined);
    return count;
  }, []);

  /** Uploads what is waiting. Resolves to how many records still wait. */
  const flushPending = useCallback(async (): Promise<number> => {
    if (flushingRef.current) return -1;
    const { localOnly: isLocalOnly, networkOnline: isOnline, user: currentUser } = appStateSnapshotRef.current;
    const owner = pendingOwnerRef.current;
    if (!owner || isLocalOnly || !isOnline || !currentUser || currentUser.isAnonymous || currentUser.uid !== owner || dataOwnerRef.current !== owner) {
      return savePending();
    }
    setCloudNetworkEnabled(true).catch(() => undefined);
    flushingRef.current = true;
    try {
      for (const [cloudName, key] of cloudArrayCollections) {
        const waiting = pendingRef.current.get(key);
        if (!waiting?.size) continue;
        for (const id of Array.from(waiting)) {
          const find = () => ((appStateSnapshotRef.current.state[key] as { id: string }[]) || []).find(item => item?.id === id);
          const item = find();
          if (!item) {
            waiting.delete(id); // deleted since; the delete itself syncs through markIdDeleted
            continue;
          }
          const saved = await Promise.race([
            saveToCloud(cloudName, id, item as unknown as Record<string, unknown>).catch(err => {
              console.warn('Cloud backup failed:', cloudName, err?.code || err?.message || err);
              return false;
            }),
            new Promise<boolean>(resolve => setTimeout(() => resolve(false), 15000)),
          ]);
          // Only done if this exact version is still the latest (it may have been edited meanwhile).
          if (saved && find() === item) {
            waiting.delete(id);
            syncedRef.current.items[key].set(id, item as any);
          }
        }
      }
    } finally {
      flushingRef.current = false;
    }
    return savePending();
  }, [savePending]);

  const scheduleFlush = useCallback((ms: number) => {
    if (pendingTimerRef.current) clearTimeout(pendingTimerRef.current);
    pendingTimerRef.current = setTimeout(async () => {
      pendingTimerRef.current = null;
      const left = await flushPending();
      if (left > 0) scheduleFlush(20000);
    }, ms);
  }, [flushPending]);

  // Load this account's waiting list (saved on the phone) whenever the account changes.
  useEffect(() => {
    const owner = dataOwner && dataOwner !== LOCAL_DATA_OWNER ? dataOwner : null;
    pendingOwnerRef.current = owner;
    pendingRef.current = new Map();
    prevItemsRef.current = null;
    setPendingBackupCount(0);
    if (!owner) return;
    AsyncStorage.getItem(`${PENDING_BACKUP_KEY}:${owner}`)
      .then(raw => {
        if (pendingOwnerRef.current !== owner || !raw) return;
        const saved: Record<string, string[]> = JSON.parse(raw);
        Object.entries(saved).forEach(([key, ids]) => {
          const set = pendingRef.current.get(key as CloudArrayKey) || new Set<string>();
          (ids || []).forEach(id => set.add(id));
          pendingRef.current.set(key as CloudArrayKey, set);
        });
        if (savePending() > 0) scheduleFlush(1500);
      })
      .catch(() => undefined);
  }, [dataOwner, savePending, scheduleFlush]);

  // Records added or changed here (not ones that just arrived from the cloud) join the list.
  useEffect(() => {
    const owner = pendingOwnerRef.current;
    if (!loaded || !owner || dataOwner !== owner) {
      prevItemsRef.current = null;
      return;
    }
    const prev = prevItemsRef.current;
    prevItemsRef.current = state;
    if (!prev) return; // the first state for this account is what was stored, not a new change
    let added = false;
    cloudArrayCollections.forEach(([, key]) => {
      const before = prev[key] as { id: string }[];
      const now = state[key] as { id: string }[];
      if (before === now) return;
      const beforeById = new Map(before.map(item => [item?.id, item]));
      const known = syncedRef.current.items[key];
      now.forEach(item => {
        if (!item?.id || beforeById.get(item.id) === item || known.get(item.id) === (item as any)) return;
        let set = pendingRef.current.get(key);
        if (!set) pendingRef.current.set(key, (set = new Set()));
        if (!set.has(item.id)) {
          set.add(item.id);
          added = true;
        }
      });
    });
    if (added) {
      savePending();
      scheduleFlush(800);
    }
  }, [state, loaded, dataOwner, savePending, scheduleFlush]);

  // Try again as soon as the phone is back online or the account's cloud is ready.
  useEffect(() => {
    if (pendingBackupCount > 0 && networkOnline && cloudOwnerReady) scheduleFlush(1000);
  }, [pendingBackupCount, networkOnline, cloudOwnerReady, scheduleFlush]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', next => {
      if (next === 'active' && pendingRef.current.size) scheduleFlush(1000);
    });
    return () => {
      sub.remove();
      if (pendingTimerRef.current) clearTimeout(pendingTimerRef.current);
    };
  }, [scheduleFlush]);

  const backUpNow = useCallback(async () => {
    const { networkOnline: isOnline, user: currentUser, localOnly: isLocalOnly } = appStateSnapshotRef.current;
    if (isLocalOnly || !currentUser || currentUser.isAnonymous) {
      showToast({ title: 'Not signed in', message: 'Sign in to back up your records to the cloud.', type: 'info' });
      return;
    }
    if (!isOnline) {
      showToast({ title: "You're offline", message: 'Your records are saved on this phone and back up when you reconnect.', type: 'warning' });
      return;
    }
    showToast({ title: 'Backing up…', message: 'Sending your latest records to the cloud.', type: 'info', duration: 1500 });
    const left = await flushPending();
    if (left === 0) showToast({ title: 'All backed up ✓', message: 'Every record is safe in the cloud.', type: 'success' });
    else if (left > 0) {
      showToast({ title: 'Could not reach the cloud', message: `${left} ${left === 1 ? 'record is' : 'records are'} saved on this phone and will retry automatically. Try mobile data if your Wi-Fi blocks it.`, type: 'warning', duration: 4500 });
      scheduleFlush(20000);
    }
  }, [flushPending, scheduleFlush, showToast]);

  return { readOwnerState, asyncStorageTimerRef, writeOwnerState, switchDataOwner, appStateSnapshotRef, pendingCloudRef, flushTimerRef, flushCloudUpdates, queueCloudUpdate, cloudUid, cloudOwnerReady, waitingForCloud, cloudWaitExpired, setCloudWaitExpired, dataSettling, pendingRef, pendingOwnerRef, prevItemsRef, flushingRef, pendingTimerRef, pendingBackupCount, setPendingBackupCount, savePending, flushPending, scheduleFlush, backUpNow };
}
