import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { showAlert } from '@/lib/dialog';
import { Button, Field } from '@/components/ui';
import { parseAmount } from '@/lib/format';
import { useStore } from '@/lib/store';
import { colors } from '@/lib/theme';

/** For utang that wasn't recorded as a sale in the app, e.g. balances copied from a notebook. */
export default function OldUtang() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { customers, addManualUtang } = useStore();
  const c = customers.find((x) => x.id === id);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  if (!c) return null;

  const save = () => {
    const v = parseAmount(amount);
    if (isNaN(v) || v <= 0) return showAlert('Enter an amount', 'How much does this customer already owe?');
    addManualUtang({ customerId: c.id, amount: v, note: note || 'Old balance' });
    router.back();
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 20, gap: 12 }} keyboardShouldPersistTaps="handled">
      <Text style={{ fontSize: 15, color: colors.muted }}>
        Add utang for {c.name} that isn't a rice sale in the app — for example a balance from your old notebook.
      </Text>
      <Field label="Amount (₱)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" autoFocus placeholder="e.g. 1350" />
      <Field label="Note" value={note} onChangeText={setNote} placeholder="Old balance" />
      <Button title="Add to utang" onPress={save} />
    </ScrollView>
  );
}
