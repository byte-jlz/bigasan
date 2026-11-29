import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { showAlert } from '@/lib/dialog';
import { Avatar, Button, Card, Empty, Field, styles as ui } from '@/components/ui';
import { dayDate, kg, peso, pesoShort, relativeDate, timeLabel } from '@/lib/format';
import { cancelReminder, reminderMoment } from '@/lib/notify';
import { Txn, useStore } from '@/lib/store';
import { colors, isIOS, radius } from '@/lib/theme';

const METHOD: Record<string, string> = { cash: 'cash', gcash: 'GCash', other: 'other' };

function txnTitle(t: Txn): string {
  if (t.kind === 'payment') return `Payment (${METHOD[t.paidWith] ?? t.paidWith})`;
  if (!t.riceId) return t.note ?? 'Utang';
  return `${t.riceName ?? 'Rice'} · ${kg(t.kg ?? 0)}${t.paidWith === 'cash' ? ' (cash)' : ''}`;
}

export default function CustomerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { summaries, txns, deleteTxn, updateCustomer, deleteCustomer } = useStore();
  const c = summaries.find((x) => x.id === id);
  const [editing, setEditing] = useState(false);
  const [phone, setPhone] = useState(c?.phone ?? '');
  const [address, setAddress] = useState(c?.address ?? '');

  if (!c) {
    return <Empty icon="person-outline" title="Customer not found" body="They may have been removed." />;
  }

  const history = txns.filter((t) => t.customerId === c.id);
  const due = c.reminder ? new Date(c.reminder.dueDate) : undefined;

  const confirmDelete = (t: Txn) =>
    showAlert('Delete this entry?', `${txnTitle(t)} — ${peso(t.amount)}. Use this only to fix a mistake.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteTxn(t.id) },
    ]);

  const saveDetails = () => {
    updateCustomer(c.id, { phone: phone.trim() || undefined, address: address.trim() || undefined });
    setEditing(false);
  };

  const removeCustomer = () => {
    if (c.balance > 0) return showAlert('Still has utang', 'You can remove a customer once their balance is fully paid.');
    showAlert(`Remove ${c.name}?`, 'Their past sales stay in your daily totals.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          await cancelReminder(c.reminder?.notificationId);
          deleteCustomer(c.id);
          router.back();
        },
      },
    ]);
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: isIOS ? 20 : 16, gap: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
      <Stack.Screen
        options={{
          title: isIOS ? '' : c.name,
          headerRight: () => (
            <Pressable accessibilityRole="button" onPress={() => (editing ? saveDetails() : setEditing(true))} style={{ padding: 6 }}>
              <Text style={{ fontSize: 17, color: colors.green, fontWeight: editing ? '700' : '400' }}>{editing ? 'Done' : 'Edit'}</Text>
            </Pressable>
          ),
        }}
      />

      <View style={{ alignItems: isIOS ? 'center' : 'flex-start', gap: 6 }}>
        {isIOS ? <Avatar name={c.name} size={72} /> : null}
        {isIOS ? <Text style={{ fontSize: 24, fontWeight: '800', color: colors.ink }}>{c.name}</Text> : null}
        {!editing ? (
          <Text style={{ fontSize: 14, color: colors.muted }}>
            {[c.phone, c.address].filter(Boolean).join(' · ') || 'No phone or address yet — tap Edit'}
          </Text>
        ) : null}
      </View>

      {editing ? (
        <View style={{ gap: 10 }}>
          <Field label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="09xx xxx xxxx" />
          <Field label="Address / Purok" value={address} onChangeText={setAddress} placeholder="e.g. Purok 3" />
          <Button title="Remove customer" kind="text" onPress={removeCustomer} />
        </View>
      ) : null}

      <View style={[s.balance, { borderRadius: radius.card }]}>
        <Text style={{ fontSize: 13, fontWeight: '600', color: isIOS ? colors.muted : colors.orangeDark }}>Balance owed</Text>
        <Text style={{ fontSize: 36, fontWeight: '800', color: c.balance > 0 ? colors.orange : colors.paid }}>
          {peso(Math.max(c.balance, 0))}
        </Text>
        {c.balance < 0 ? (
          <Text style={{ fontSize: 13, color: colors.paid }}>Overpaid by {peso(-c.balance)} (credit)</Text>
        ) : null}
        {c.balance > 0 && due ? (
          <View style={[s.badge, { backgroundColor: c.overdue ? colors.redSoft : colors.greenSoft }]}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: c.overdue ? colors.red : colors.greenDark }}>
              {c.overdue ? `OVERDUE · was due ${dayDate(due)}` : `DUE ${dayDate(due).toUpperCase()}`}
            </Text>
          </View>
        ) : null}
        {c.balance > 0 && c.reminder ? (
          <Text style={{ fontSize: 12, color: colors.muted }}>
            Reminder: {dayDate(reminderMoment(c.reminder.dueDate, c.reminder.daysBefore, c.reminder.hour, c.reminder.minute))} at{' '}
            {timeLabel(c.reminder.hour, c.reminder.minute)}
          </Text>
        ) : null}
      </View>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button
          title="Record payment"
          onPress={() => router.push(`/payment/${c.id}`)}
          disabled={c.balance <= 0}
          style={{ flex: 1, paddingHorizontal: 8 }}
        />
        <Button
          title="Set reminder"
          icon="notifications-outline"
          kind={isIOS ? 'soft' : 'outline'}
          onPress={() => router.push(`/reminder/${c.id}`)}
          style={{ flex: 1, paddingHorizontal: 8 }}
        />
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button
          title="New utang sale"
          kind="text"
          icon="bag-handle-outline"
          onPress={() => router.push({ pathname: '/sell', params: { mode: 'utang', customerId: c.id } })}
          style={{ flex: 1 }}
        />
        <Button title="Add old balance" kind="text" icon="create-outline" onPress={() => router.push(`/old-utang/${c.id}`)} style={{ flex: 1 }} />
      </View>

      <Text style={{ fontSize: isIOS ? 20 : 16, fontWeight: isIOS ? '700' : '600', color: colors.ink }}>History</Text>
      {history.length === 0 ? (
        <Text style={{ color: colors.muted }}>No entries yet.</Text>
      ) : (
        <Card style={{ padding: 0, backgroundColor: isIOS ? colors.card : 'transparent' }}>
          {history.map((t, i) => {
            const pay = t.kind === 'payment';
            return (
              <Pressable
                key={t.id}
                onLongPress={() => confirmDelete(t)}
                accessibilityHint="Long press to delete"
                style={[ui.row, i < history.length - 1 && ui.rowDivider]}
              >
                {!isIOS ? (
                  <View style={[s.icon, { backgroundColor: pay ? '#DCE8DF' : colors.orangeSoft }]}>
                    <Ionicons name={pay ? 'arrow-up' : 'bag-handle-outline'} size={20} color={pay ? colors.paid : colors.orange} />
                  </View>
                ) : null}
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={ui.rowTitle}>{txnTitle(t)}</Text>
                  <Text style={ui.rowSub}>
                    {relativeDate(t.date)}
                    {t.note && t.riceId ? ` · ${t.note}` : ''}
                    {t.note && pay ? ` · ${t.note}` : ''}
                  </Text>
                </View>
                <Text style={[ui.amount, { color: pay ? colors.paid : t.paidWith === 'cash' ? colors.muted : colors.orange }]}>
                  {pay ? '−' : t.paidWith === 'cash' ? '' : '+'}
                  {pesoShort(t.amount)}
                </Text>
              </Pressable>
            );
          })}
        </Card>
      )}
      {history.length > 0 ? (
        <Text style={{ fontSize: 12, color: colors.muted, textAlign: 'center' }}>Long-press an entry to delete a mistake.</Text>
      ) : null}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  balance: {
    backgroundColor: isIOS ? colors.card : colors.orangeSoft,
    borderWidth: isIOS ? 1 : 0,
    borderColor: colors.line,
    padding: 18,
    alignItems: isIOS ? 'center' : 'flex-start',
    gap: 6,
  },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10 },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
