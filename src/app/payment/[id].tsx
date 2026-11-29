import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { showAlert } from '@/lib/dialog';
import { Avatar, Button, Card, Chip, Field, Segmented, SectionLabel } from '@/components/ui';
import { parseAmount, peso, pesoShort } from '@/lib/format';
import { cancelReminder } from '@/lib/notify';
import { PaidWith, useStore } from '@/lib/store';
import { colors, isIOS } from '@/lib/theme';

export default function PaymentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { summaries, addPayment, updateCustomer } = useStore();
  const c = summaries.find((x) => x.id === id);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<Exclude<PaidWith, 'utang'>>('cash');
  const [note, setNote] = useState('');

  if (!c) return null;

  const value = parseAmount(amount);
  const remaining = Math.round((c.balance - (isNaN(value) ? 0 : value)) * 100) / 100;
  const quick = [500, 1000].filter((n) => n < c.balance);

  const save = async () => {
    if (isNaN(value) || value <= 0) return showAlert('Enter an amount', 'How much did they pay?');
    addPayment({ customerId: c.id, amount: value, paidWith: method, note });
    // Fully paid → the due-date reminder is no longer needed
    if (remaining <= 0 && c.reminder) {
      await cancelReminder(c.reminder.notificationId);
      updateCustomer(c.id, { reminder: undefined });
    }
    router.back();
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: isIOS ? 20 : 24, gap: 16 }} keyboardShouldPersistTaps="handled">
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}>
        <Avatar name={c.name} />
        <View>
          <Text style={{ fontSize: 15, fontWeight: '600', color: colors.ink }}>{c.name}</Text>
          <Text style={{ fontSize: 13, color: colors.muted }}>Owes {peso(c.balance)}</Text>
        </View>
      </Card>

      <View style={{ alignItems: 'center', gap: 4 }}>
        <Text style={{ fontSize: 13, fontWeight: '600', color: colors.muted }}>Amount paid</Text>
        <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
          <Text style={{ fontSize: 44, fontWeight: '800', color: colors.ink }}>₱</Text>
          <TextInput
            value={amount}
            onChangeText={setAmount}
            placeholder="0"
            placeholderTextColor="#9AA29D"
            keyboardType="decimal-pad"
            autoFocus
            accessibilityLabel="Amount paid"
            style={{ fontSize: 44, fontWeight: '800', color: colors.ink, minWidth: 80 }}
          />
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
        {quick.map((n) => (
          <Chip key={n} label={pesoShort(n)} on={value === n} onPress={() => setAmount(String(n))} />
        ))}
        <Chip label={`Pay all ${pesoShort(c.balance)}`} on={value === c.balance} onPress={() => setAmount(String(c.balance))} />
      </View>

      <View>
        <SectionLabel>Paid with</SectionLabel>
        <Segmented
          options={[
            { value: 'cash', label: 'Cash' },
            { value: 'gcash', label: 'GCash' },
            { value: 'other', label: 'Other' },
          ]}
          value={method}
          onChange={setMethod}
        />
      </View>

      <Field label="Note (optional)" value={note} onChangeText={setNote} placeholder="e.g. partial payment" />

      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ fontSize: 15, color: colors.muted }}>{remaining < 0 ? 'Extra (credit)' : 'Remaining after this'}</Text>
        <Text style={{ fontSize: 15, fontWeight: '700', color: remaining > 0 ? colors.orange : colors.paid }}>
          {peso(Math.abs(remaining))}
        </Text>
      </View>
      <Button title="Save payment" onPress={save} />
    </ScrollView>
  );
}
