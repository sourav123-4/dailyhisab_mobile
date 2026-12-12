import AsyncStorage from '@react-native-async-storage/async-storage';
import { reloadAppAsync } from 'expo';
import { GoogleSignin, isCancelledResponse, isErrorWithCode, isSuccessResponse, isGoogleSigninNativeAvailable, statusCodes } from '../../services/googleAuth';
import React, { useCallback } from 'react';
import { Alert, Keyboard, Platform } from 'react-native';
import { ACTIVE_ENV } from '../../config/active-env';
import { cleanAuthError, loginWithEmail, loginWithGoogleIdToken, logoutUser as firebaseLogout, registerWithEmail, resetPassword, updateUserProfile } from '../../services/firebase';
import { setActiveCloudUid } from '../../services/sync';
import { HisabState, Tab } from '../../types';
import { AuthGate } from '../../components/AuthGate';
import { getAppTheme } from '../../theme/appTheme';
import { LOCAL_DATA_OWNER } from '../../services/dataOwner';
import { LOCAL_ONLY_KEY, CACHED_USER_KEY, defaultState, emptySyncedItems } from './helpers';
import type { Stage7 } from './hisab';

export function useHisabAuth(h: Stage7) {
  const { appStateSnapshotRef, authBusy, authError, authForm, authMode, authReady, backUpNow, handleSetLocalOnly, localOnly, pendingRef, recorderState, savePending, setActiveTab, setAuthBusy, setAuthError, setAuthForm, setAuthMode, setIsLocked, setState, setUser, showToast, startRecording, state, stopRecording, switchDataOwner, syncedRef, user } = h;
  const openTab = useCallback((tab: Tab) => {
    setActiveTab(current => (current === tab ? current : tab));
  }, []);

  const openAuth = useCallback(() => {
    handleSetLocalOnly(false);
  }, [handleSetLocalOnly]);

  const toggleVoiceEntry = useCallback(() => {
    if (recorderState.isRecording) {
      stopRecording();
    } else {
      openTab('hisab');
      startRecording();
    }
  }, [openTab, recorderState.isRecording, startRecording, stopRecording]);

  function handleEmailAuth() {
    if (!authForm.email.trim() || !authForm.password) {
      setAuthError('Enter email and password.');
      return;
    }
    setAuthBusy(true);
    setAuthError('');
    const action = authMode === 'register'
      ? registerWithEmail(authForm.email, authForm.password, authForm.name)
      : loginWithEmail(authForm.email, authForm.password);
    action
      .then((loggedUser: any) => {
        showToast({
          title: authMode === 'register' ? 'Account Created' : 'Welcome Back!',
          message: authMode === 'register'
            ? 'Account registered successfully.'
            : `Signed in as ${loggedUser?.displayName || loggedUser?.email || authForm.email}`,
          type: 'success',
        });
      })
      .catch(err => setAuthError(cleanAuthError(err)))
      .finally(() => setAuthBusy(false));
  }

  function handleResetPassword() {
    if (!authForm.email.trim()) {
      setAuthError('Enter your email first.');
      return;
    }
    setAuthBusy(true);
    setAuthError('');
    resetPassword(authForm.email)
      .then(() => {
        showToast({
          title: 'Password Reset',
          message: `Reset email sent to ${authForm.email}`,
          type: 'success',
        });
        setAuthError('Password reset email sent.');
      })
      .catch(err => setAuthError(cleanAuthError(err)))
      .finally(() => setAuthBusy(false));
  }

  async function handleGoogleAuth() {
    Keyboard.dismiss();
    setAuthError('');
    if (!isGoogleSigninNativeAvailable()) {
      setAuthError(
        'Google Sign-In requires a native development build (npx expo run:android) and cannot run inside the Expo Go app. Please use Email/Password sign-in in Expo Go or run the native build.',
      );
      return;
    }
    if (Platform.OS === 'android' && !ACTIVE_ENV.GOOGLE_ANDROID_CLIENT_ID) {
      setAuthError(
        'Google sign-in needs the Android OAuth client in google-services.json for com.dailyhisab.mobile. Add this app SHA-1 in Firebase, download the new file, and rebuild.',
      );
      return;
    }
    setAuthBusy(true);
    try {
      if (Platform.OS === 'android') {
        await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      }
      await GoogleSignin.signOut().catch(() => undefined);
      // Google's own sign-in can also fail once on a slow Wi-Fi start (NETWORK_ERROR / code 7):
      // ask once more before showing an error.
      let response;
      try {
        response = await GoogleSignin.signIn();
      } catch (first) {
        const text = `${(first as any)?.code ?? ''} ${(first as any)?.message ?? ''}`;
        if (!/NETWORK_ERROR|\b7\b|network/i.test(text)) throw first;
        await new Promise(resolve => setTimeout(resolve, 1500));
        response = await GoogleSignin.signIn();
      }
      if (isCancelledResponse(response)) return;
      if (!isSuccessResponse(response) || !response.data.idToken) {
        setAuthError('Google did not return an ID token. Check Firebase Google provider setup.');
        return;
      }
      const loggedUser = await loginWithGoogleIdToken(response.data.idToken);
      showToast({
        title: 'Welcome Back!',
        message: `Signed in with Google as ${loggedUser?.displayName || loggedUser?.email || 'User'}`,
        type: 'success',
      });
    } catch (err) {
      // Shown in the debugger console: the exact code tells Google, Play Services and Firebase errors apart.
      console.warn('Google sign-in failed:', (err as any)?.code, (err as any)?.message);
      if (isErrorWithCode(err)) {
        if (err.code === statusCodes.SIGN_IN_CANCELLED || err.code === statusCodes.IN_PROGRESS) return;
        if (err.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
          setAuthError('Google Play Services is not available or needs an update.');
          return;
        }
      }
      setAuthError(cleanAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  }

  const handleLogout = useCallback(async () => {
    // Records not in the cloud yet would stay only on this phone: say so before signing out.
    if (pendingRef.current.size && savePending() > 0) {
      const count = savePending();
      const proceed = await new Promise<boolean>(resolve => {
        Alert.alert(
          'Not backed up yet',
          `${count} ${count === 1 ? 'record has' : 'records have'} not reached the cloud yet. They stay safe on this phone and back up next time you sign in here, but you will not see them on another phone until then.`,
          [
            { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
            { text: 'Back up now', onPress: () => { backUpNow().catch(() => undefined); resolve(false); } },
            { text: 'Sign out anyway', style: 'destructive', onPress: () => resolve(true) },
          ],
        );
      });
      if (!proceed) return;
    }
    try {
      await firebaseLogout();
      await GoogleSignin.signOut().catch(() => undefined);
    } catch {
      // ignore
    }
    await AsyncStorage.multiRemove([CACHED_USER_KEY, LOCAL_ONLY_KEY]).catch(() => undefined);
    setActiveCloudUid(null);
    handleSetLocalOnly(false);
    setUser(null);
    setIsLocked(false);
    await switchDataOwner(null);
    showToast({
      title: 'Logged Out',
      message: 'You have been logged out successfully.',
      type: 'info',
    });
  }, [handleSetLocalOnly, showToast, switchDataOwner, savePending, backUpNow]);

  const handleSaveProfile = useCallback(async ({ displayName }: { displayName: string }) => {
    try {
      await updateUserProfile(displayName);
      setUser((current: any) => current ? { ...current, displayName } : current);
      showToast({
        title: 'Profile Updated',
        message: 'Your name has been updated successfully.',
        type: 'success',
      });
    } catch (err: any) {
      showToast({
        title: 'Update Failed',
        message: err?.message || 'Could not update profile',
        type: 'danger',
      });
      throw err;
    }
  }, [showToast]);

  const handlePasswordChangeFromProfile = useCallback(async () => {
    if (user?.email) {
      try {
        await resetPassword(user.email);
        showToast({
          title: 'Password Reset Sent',
          message: `A reset email has been sent to ${user.email}`,
          type: 'success',
        });
      } catch (err: any) {
        showToast({
          title: 'Reset Failed',
          message: err?.message || 'Could not send reset email',
          type: 'danger',
        });
      }
    }
  }, [user, showToast]);

  const getThemeBg = () => {
    return getAppTheme(state.theme).bg;
  };

  const shouldShowAuthGate = authReady && (!localOnly && (!user || user.isAnonymous));

  const renderAuthGate = () => (
    <AuthGate
      mode={authMode}
      setMode={setAuthMode}
      form={authForm}
      setForm={setAuthForm}
      busy={authBusy}
      error={authError}
      googleDisabled={authBusy}
      onEmailAuth={handleEmailAuth}
      onGoogle={handleGoogleAuth}
      onReset={handleResetPassword}
      onLocal={() => {
        switchDataOwner(LOCAL_DATA_OWNER);
        handleSetLocalOnly(true);
        showToast({
          title: 'Offline Mode Active',
          message: 'Using Daily Hisab locally on this device',
          type: 'info',
        });
      }}
      clearError={() => setAuthError('')}
    />
  );

  const setCurrentTab = useCallback((tab: Tab) => {
    setActiveTab(current => current === tab ? current : tab);
  }, []);

  const unlock = useCallback(() => setIsLocked(false), []);

  /** Saves a new PIN hash and turns the lock on, or turns it off when given null. */
  const setAppLockPin = useCallback((pinHash: string | null) => {
    setState(current => ({
      ...current,
      pinEnabled: Boolean(pinHash),
      securityPin: pinHash || '',
      pinNeedsUpdate: false,
    }));
  }, []);

  const upgradePinHash = useCallback((pinHash: string) => {
    setState(current => (current.pinEnabled ? { ...current, securityPin: pinHash } : current));
  }, []);

  const resetAppLockAfterVerification = useCallback(() => {
    setAppLockPin(null);
    setIsLocked(false);
    showToast({
      title: 'App lock turned off',
      message: 'Turn it on again in Settings with a new PIN.',
      type: 'info',
    });
  }, [setAppLockPin, showToast]);

  const eraseLocalDataAndSignOut = useCallback(async () => {
    // Sign out first: every sync path is gated on a signed-in user, so emptying local data
    // afterwards cannot be mistaken for deletions and pushed to the cloud.
    syncedRef.current = emptySyncedItems();
    await handleLogout();
    try {
      const keys = await AsyncStorage.getAllKeys();
      await AsyncStorage.multiRemove(keys.filter(key => key.startsWith('dailyhisab.') || key.startsWith('@titan') || key.startsWith('wellth.')));
    } catch {
      // Reloading below still clears in-memory state even if some keys remain.
    }
    await reloadAppAsync('Erased local data after a forgotten PIN').catch(() => {
      setState(defaultState);
      setIsLocked(false);
    });
  }, [handleLogout]);
  // Never lock without a PIN to unlock with; screens offer PIN setup instead.
  const lock = useCallback(() => {
    if (appStateSnapshotRef.current.state.pinEnabled) setIsLocked(true);
  }, []);
  const patchState = useCallback((partial: Partial<HisabState>) => {
    setState(prev => ({ ...prev, ...partial }));
  }, []);

  return { openTab, openAuth, toggleVoiceEntry, handleEmailAuth, handleResetPassword, handleGoogleAuth, handleLogout, handleSaveProfile, handlePasswordChangeFromProfile, getThemeBg, shouldShowAuthGate, renderAuthGate, setCurrentTab, unlock, setAppLockPin, upgradePinHash, resetAppLockAfterVerification, eraseLocalDataAndSignOut, lock, patchState };
}
