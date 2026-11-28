import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { buildFitnessReminderPlan } from '../utils/fitnessReminderPlan';

const ENABLED_KEY = 'wellth.fitnessReminders.enabled.v1';
const FINGERPRINT_KEY = 'wellth.fitnessReminders.fingerprint.v1';
const CHANNEL_ID = 'fitness';
/** Marks notifications this module owns, so it never cancels the Hisab due reminders. */
export const FITNESS_REMINDER_SOURCE = 'wellth-fitness';

type PlanInput = Omit<Parameters<typeof buildFitnessReminderPlan>[0], 'now'>;

let handlerInstalled = false;
let lastFingerprint: string | null = null;
let running: Promise<void> = Promise.resolve();
let lastInput: PlanInput | null = null;

function installHandler() {
  if (handlerInstalled) return;
  handlerInstalled = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Workout & nutrition',
    description: 'Training-day reminders, rest-day notes and the evening protein nudge',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

/** null = not chosen yet (on by default once notification permission is granted). */
export async function getFitnessRemindersEnabled(): Promise<boolean | null> {
  const raw = await AsyncStorage.getItem(ENABLED_KEY).catch(() => null);
  return raw === null ? null : raw === 'true';
}

async function cancelOwn() {
  const pending = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  await Promise.all(
    pending
      .filter(req => req.content.data?.source === FITNESS_REMINDER_SOURCE)
      .map(req => Notifications.cancelScheduledNotificationAsync(req.identifier).catch(() => undefined)),
  );
  lastFingerprint = '';
  await AsyncStorage.setItem(FINGERPRINT_KEY, '').catch(() => undefined);
}

/** Turns TitanFit reminders on (asking for permission) or off. Resolves to the resulting state. */
export async function setFitnessRemindersEnabled(enabled: boolean): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  if (!enabled) {
    await AsyncStorage.setItem(ENABLED_KEY, 'false');
    await cancelOwn();
    return false;
  }
  await ensureChannel();
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
  const granted = status === 'granted';
  await AsyncStorage.setItem(ENABLED_KEY, granted ? 'true' : 'false');
  lastFingerprint = null;
  await AsyncStorage.removeItem(FINGERPRINT_KEY).catch(() => undefined);
  return granted;
}

async function sync(input: PlanInput) {
  const enabled = await getFitnessRemindersEnabled();
  if (enabled === false) return;
  const { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') return;
  if (enabled === null) await AsyncStorage.setItem(ENABLED_KEY, 'true');

  const plan = buildFitnessReminderPlan({ ...input, now: new Date() });
  const fingerprint = plan.map(r => `${r.id}@${r.at}:${r.title}|${r.body}`).join('\n');
  if (lastFingerprint === null) lastFingerprint = await AsyncStorage.getItem(FINGERPRINT_KEY).catch(() => null);
  if (fingerprint === lastFingerprint) return;

  await ensureChannel();
  await cancelOwn();
  for (const r of plan) {
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content: { title: r.title, body: r.body, data: { source: FITNESS_REMINDER_SOURCE } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL_ID },
    }).catch(() => undefined);
  }
  lastFingerprint = fingerprint;
  await AsyncStorage.setItem(FINGERPRINT_KEY, fingerprint).catch(() => undefined);
}

/** Reschedules TitanFit's notifications. Serialised and a no-op when nothing changed. */
export function syncFitnessReminders(input: PlanInput) {
  if (Platform.OS === 'web') return;
  installHandler();
  lastInput = input;
  running = running.then(() => sync(input)).catch(() => undefined);
}

/** True when TitanFit reminders will be sent: turned on, or not chosen yet with permission granted. */
export async function fitnessRemindersActive(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const enabled = await getFitnessRemindersEnabled();
  if (enabled === false) return false;
  const { status } = await Notifications.getPermissionsAsync().catch(() => ({ status: 'undetermined' as const }));
  return status === 'granted';
}

/** Turns reminders on or off from Settings and reschedules with the latest data. */
export async function toggleFitnessReminders(enabled: boolean): Promise<boolean> {
  const result = await setFitnessRemindersEnabled(enabled).catch(() => false);
  if (result && lastInput) syncFitnessReminders(lastInput);
  return result;
}

/** Calls `open` when a TitanFit notification is tapped. Returns an unsubscribe function. */
export function onFitnessReminderTapped(open: () => void) {
  if (Platform.OS === 'web') return () => {};
  const sub = Notifications.addNotificationResponseReceivedListener(response => {
    if (response.notification.request.content.data?.source === FITNESS_REMINDER_SOURCE) open();
  });
  return () => sub.remove();
}
