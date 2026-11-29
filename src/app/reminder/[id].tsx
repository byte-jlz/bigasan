import Ionicons from '@expo/vector-icons/Ionicons';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { showAlert } from '@/lib/dialog';
import { Avatar, Button, Card, Chip, SectionLabel } from '@/components/ui';
import { addDays, dayDate, peso, startOfDay, timeLabel } from '@/lib/format';
import { cancelReminder, ensureNotificationPermission, reminderMoment, scheduleUtangReminder } from '@/lib/notify';
import { useStore } from '@/lib/store';
import { colors, isIOS, isWeb, radius } from '@/lib/theme';
import { toDateValue, toTimeValue, WebDateInput } from '@/components/web-date-input';

const BEFORE = [
  { days: 0, label: 'On the due date' },
  { days: 1, label: '1 day before' },
  { days: 3, label: '3 days before' },
];

export default function ReminderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { summaries, updateCustomer } = useStore();
  const c = summaries.find((x) => x.id === id);

  const today = startOfDay(new Date());
  const [due, setDue] = useState<Date>(c?.reminder ? new Date(c.reminder.dueDate) : addDays(today, 7));
  const [daysBefore, setDaysBefore] = useState(c?.reminder?.daysBefore ?? 1);
  const [hour, setHour] = useState(c?.reminder?.hour ?? 8);
  const [minute, setMinute] = useState(c?.reminder?.minute ?? 0);
  const [saving, setSaving] = useState(false);

  if (!c) return null;

  const timeValue = new Date(today);
  timeValue.setHours(hour, minute);
  const fireAt = reminderMoment(due.toISOString(), daysBefore, hour, minute);
  const fireInPast = fireAt.getTime() <= Date.now();

  const pickDateAndroid = () =>
    DateTimePickerAndroid.open({
      value: due,
      mode: 'date',
      minimumDate: today,
      onChange: (e, d) => e.type === 'set' && d && setDue(startOfDay(d)),
    });

  const pickTimeAndroid = () =>
    DateTimePickerAndroid.open({
      value: timeValue,
      mode: 'time',
      onChange: (e, d) => {
        if (e.type === 'set' && d) {
          setHour(d.getHours());
          setMinute(d.getMinutes());
        }
      },
    });

  const save = async () => {
    setSaving(true);
    try {
      await cancelReminder(c.reminder?.notificationId);
      let notificationId: string | undefined;
      const allowed = await ensureNotificationPermission();
      if (allowed) {
        notificationId = await scheduleUtangReminder({
          customerName: c.name,
          balance: c.balance,
          when: fireAt,
          dueLabel: daysBefore === 0 ? 'today' : `on ${dayDate(due)}`,
        });
      }
      updateCustomer(c.id, {
        reminder: { dueDate: startOfDay(due).toISOString(), daysBefore, hour, minute, notificationId },
      });
      if (isWeb) {
        showAlert('Due date saved', 'The web app can’t send phone reminders. When the due date passes, this customer turns red as overdue in the Utang list.');
      } else if (!allowed) {
        showAlert('Due date saved', 'Notifications are turned off for Bigasan, so you won\'t get a phone reminder. You can allow them in your phone Settings.');
      }
      router.back();
    } finally {
      setSaving(false);
    }
  };

  const clear = async () => {
    await cancelReminder(c.reminder?.notificationId);
    updateCustomer(c.id, { reminder: undefined });
    router.back();
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: isIOS ? 20 : 24, gap: 16, paddingBottom: 48 }}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}>
        <Avatar name={c.name} />
        <View>
          <Text style={{ fontSize: 15, fontWeight: '600', color: colors.ink }}>{c.name}</Text>
          <Text style={{ fontSize: 13, color: colors.muted }}>Owes {peso(Math.max(c.balance, 0))}</Text>
        </View>
      </Card>

      <View>
        <SectionLabel>Due date</SectionLabel>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
          {[7, 15, 30].map((n) => (
            <Chip
              key={n}
              label={n === 7 ? '1 week' : `${n} days`}
              on={startOfDay(due).getTime() === addDays(today, n).getTime()}
              onPress={() => setDue(addDays(today, n))}
            />
          ))}
        </View>
        {isWeb ? (
          <WebDateInput
            type="date"
            label="Due date"
            value={toDateValue(due)}
            min={toDateValue(today)}
            onChange={(v) => {
              const [y, m, d] = v.split('-').map(Number);
              setDue(new Date(y, m - 1, d));
            }}
          />
        ) : isIOS ? (
          <Card style={{ padding: 4 }}>
            <DateTimePicker
              value={due}
              mode="date"
              display="inline"
              minimumDate={today}
              accentColor={colors.green}
              onChange={(_, d) => d && setDue(startOfDay(d))}
            />
          </Card>
        ) : (
          <Pressable accessibilityRole="button" onPress={pickDateAndroid} style={[s.pickRow, { borderRadius: radius.field }]}>
            <Ionicons name="calendar-outline" size={22} color={colors.green} />
            <Text style={{ flex: 1, fontSize: 16, color: colors.ink }}>{dayDate(due)}, {due.getFullYear()}</Text>
            <Text style={{ fontSize: 14, color: colors.green, fontWeight: '600' }}>Change</Text>
          </Pressable>
        )}
      </View>

      <View>
        <SectionLabel>Remind me</SectionLabel>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
          {BEFORE.map((b) => (
            <Chip key={b.days} label={b.label} on={daysBefore === b.days} onPress={() => setDaysBefore(b.days)} />
          ))}
        </View>
        {isWeb ? (
          <WebDateInput
            type="time"
            label="Reminder time"
            value={toTimeValue(hour, minute)}
            onChange={(v) => {
              const [h, m] = v.split(':').map(Number);
              setHour(h);
              setMinute(m);
            }}
          />
        ) : isIOS ? (
          <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 }}>
            <Text style={{ fontSize: 15, color: colors.ink }}>Time</Text>
            <DateTimePicker
              value={timeValue}
              mode="time"
              display="compact"
              accentColor={colors.green}
              onChange={(_, d) => {
                if (d) {
                  setHour(d.getHours());
                  setMinute(d.getMinutes());
                }
              }}
            />
          </Card>
        ) : (
          <Pressable accessibilityRole="button" onPress={pickTimeAndroid} style={[s.pickRow, { borderRadius: radius.field }]}>
            <Ionicons name="time-outline" size={22} color={colors.green} />
            <Text style={{ flex: 1, fontSize: 16, color: colors.ink }}>{timeLabel(hour, minute)}</Text>
            <Text style={{ fontSize: 14, color: colors.green, fontWeight: '600' }}>Change</Text>
          </Pressable>
        )}
      </View>

      <Text style={{ fontSize: 14, color: colors.muted, textAlign: 'center' }}>
        Due <Text style={{ fontWeight: '700', color: colors.ink }}>{dayDate(due)}</Text>
        {fireInPast ? ' · that reminder time has already passed' : ` · reminder on ${dayDate(fireAt)} at ${timeLabel(hour, minute)}`}
      </Text>
      <Button title={saving ? 'Saving…' : 'Save reminder'} onPress={save} disabled={saving} />
      {c.reminder ? <Button title="Remove due date" kind="text" onPress={clear} /> : null}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: '#727B75',
    paddingHorizontal: 14,
    height: 56,
  },
});
