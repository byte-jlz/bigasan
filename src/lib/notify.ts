import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { peso } from './format';
import type { Reminder } from './model';

const CHANNEL_ID = 'utang-reminders';

// Show reminders even while the app is open (phones only; the web console has no reminders)
if (Platform.OS !== 'web') Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** Ask for permission (and create the Android channel first, which Android 13+ needs). */
export async function ensureNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Utang reminders',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: false, allowSound: true },
  });
  return asked.granted;
}

/** When the reminder should fire: due date minus N days, at the chosen time. */
export function reminderMoment(dueDateISO: string, daysBefore: number, hour: number, minute: number): Date {
  const d = new Date(dueDateISO);
  d.setDate(d.getDate() - daysBefore);
  d.setHours(hour, minute, 0, 0);
  return d;
}

export async function scheduleUtangReminder(opts: {
  customerName: string;
  balance: number;
  when: Date;
  dueLabel: string;
}): Promise<string | undefined> {
  if (opts.when.getTime() <= Date.now()) return undefined;
  return Notifications.scheduleNotificationAsync({
    content: {
      title: `Utang due: ${opts.customerName}`,
      body: `${peso(opts.balance)} is due ${opts.dueLabel}.`,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: opts.when,
      channelId: CHANNEL_ID,
    },
  });
}

export async function cancelReminder(id?: string) {
  if (!id) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch {
    // already fired or gone
  }
}

/* ---------- Keep this phone's reminders in step with the shared due dates ---------- */


const MAP_KEY = 'bigasan:reminders:v1';
type Scheduled = Record<string, { key: string; id: string }>;

/**
 * Due dates are saved in the database and shared, but notifications live on each phone.
 * This schedules (or cancels) this phone's notifications so they match the shared due dates —
 * so a due date set on one owner's phone also reminds the other owners.
 * It never asks for permission by itself; the Set reminder screen does that.
 */
export async function syncReminders(list: { customerId: string; name: string; balance: number; reminder?: Reminder }[]) {
  if (Platform.OS === 'web') return;
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return;
  let map: Scheduled = {};
  try {
    map = JSON.parse((await AsyncStorage.getItem(MAP_KEY)) ?? '{}');
  } catch {
    map = {};
  }
  const next: Scheduled = {};
  const now = Date.now();
  for (const c of list) {
    const r = c.reminder;
    const when = r ? reminderMoment(r.dueDate, r.daysBefore, r.hour, r.minute) : null;
    const wanted = r && c.balance > 0 && when && when.getTime() > now;
    const key = wanted ? `${r!.dueDate}|${r!.daysBefore}|${r!.hour}:${r!.minute}|${Math.round(c.balance)}` : '';
    const old = map[c.customerId];
    if (old && old.key === key) {
      next[c.customerId] = old; // already scheduled correctly
      continue;
    }
    if (old) await cancelReminder(old.id);
    if (wanted) {
      const due = new Date(r!.dueDate);
      const id = await scheduleUtangReminder({
        customerName: c.name,
        balance: c.balance,
        when: when!,
        dueLabel: r!.daysBefore === 0 ? 'today' : `on ${due.toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric' })}`,
      });
      if (id) next[c.customerId] = { key, id };
    }
  }
  // Customers that disappeared (removed): cancel their reminders
  for (const [cid, s] of Object.entries(map)) if (!next[cid] && !list.some((c) => c.customerId === cid)) await cancelReminder(s.id);
  await AsyncStorage.setItem(MAP_KEY, JSON.stringify(next));
}
