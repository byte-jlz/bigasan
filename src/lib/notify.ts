import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { peso } from './format';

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
