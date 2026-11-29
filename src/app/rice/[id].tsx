import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { showAlert } from '@/lib/dialog';
import { Button, Field } from '@/components/ui';
import { parseAmount } from '@/lib/format';
import { newId, useStore } from '@/lib/store';
import { colors } from '@/lib/theme';

export default function RiceEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { rices, saveRice, deleteRice } = useStore();
  const existing = rices.find((r) => r.id === id);

  const [name, setName] = useState(existing?.name ?? '');
  const [cashPrice, setCashPrice] = useState(existing ? String(existing.cashPrice) : '');
  const [utangPrice, setUtangPrice] = useState(existing ? String(existing.utangPrice) : '');
  const [stock, setStock] = useState(existing ? String(existing.stockKg) : '0');
  const [sack, setSack] = useState(existing ? String(existing.sackKg) : '25');

  const save = () => {
    const cash = parseAmount(cashPrice);
    const utangRaw = parseAmount(utangPrice);
    const sk = parseAmount(sack);
    const st = Number(stock.replace(/[^0-9.-]/g, ''));
    if (!name.trim()) return showAlert('Name needed', 'Type the rice variety name.');
    if (isNaN(cash) || cash <= 0) return showAlert('Cash price needed', 'Enter the price per kilo when paid in cash.');
    // Left blank → utang uses the cash price
    const utang = isNaN(utangRaw) || utangRaw <= 0 ? cash : utangRaw;
    if (isNaN(sk) || sk <= 0) return showAlert('Sack size needed', 'How many kilos are in one sack?');
    saveRice({ id: existing?.id ?? newId(), name: name.trim(), cashPrice: cash, utangPrice: utang, updatedAt: new Date().toISOString(), stockKg: isNaN(st) ? 0 : st, sackKg: sk });
    router.back();
  };

  const remove = () => {
    if (!existing) return;
    showAlert(`Remove ${existing.name}?`, 'Past sales stay in your records.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          deleteRice(existing.id);
          router.back();
        },
      },
    ]);
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 20, gap: 12 }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: existing ? 'Edit rice' : 'Add rice' }} />
      <Field label="Variety name" value={name} onChangeText={setName} placeholder="e.g. Dinorado" autoCapitalize="words" />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Field label="Cash price / kg (₱)" value={cashPrice} onChangeText={setCashPrice} keyboardType="decimal-pad" placeholder="e.g. 57" style={{ flex: 1 }} />
        <Field label="Utang price / kg (₱)" value={utangPrice} onChangeText={setUtangPrice} keyboardType="decimal-pad" placeholder="e.g. 60" style={{ flex: 1 }} />
      </View>
      <Text style={{ fontSize: 13, color: colors.muted, paddingHorizontal: 4 }}>
        The utang price is used when the customer pays later. Leave it blank to use the cash price.
      </Text>
      <Field label="Kilos in one sack" value={sack} onChangeText={setSack} keyboardType="decimal-pad" />
      <Field label="Current stock (kg)" value={stock} onChangeText={setStock} keyboardType="decimal-pad" />
      <View style={{ height: 8 }} />
      <Button title="Save" onPress={save} />
      {existing ? <Button title="Remove this variety" kind="text" onPress={remove} /> : null}
    </ScrollView>
  );
}
