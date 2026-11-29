/**
 * Web version of notify.ts. The developer console has no utang reminders,
 * so this skips loading expo-notifications in the browser.
 */
export async function ensureNotificationPermission(): Promise<boolean> {
  return false;
}

export function reminderMoment(dueDateISO: string, daysBefore: number, hour: number, minute: number): Date {
  const d = new Date(dueDateISO);
  d.setDate(d.getDate() - daysBefore);
  d.setHours(hour, minute, 0, 0);
  return d;
}

export async function scheduleUtangReminder(_opts: {
  customerName: string;
  balance: number;
  when: Date;
  dueLabel: string;
}): Promise<string | undefined> {
  return undefined;
}

export async function cancelReminder(_id?: string) {}

export async function syncReminders(_list: unknown[]) {}
