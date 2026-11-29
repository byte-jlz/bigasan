import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { showAlert } from '@/lib/dialog';
import { Button, Card, Segmented, SectionLabel } from '@/components/ui';
import { kg, parseAmount } from '@/lib/format';
import { useStore } from '@/lib/store';
import { colors, isIOS, radius } from '@/lib/theme';

/** Add newly delivered rice to stock, e.g. "10 sacks of Dinorado arrived today". */
export default function Restock() {
  const { rices, addStock } = useStore();
  const [riceId, setRiceId] = useState<string | undefined>(rices[0]?.id);
  const [unit, setUnit] = useState<'sack' | 'kg'>('sack');
  const [qty, setQty] = useState('1');

  const rice = rices.find((r) => r.id === riceId);
  const n = parseAmount(qty);
  const kilos = isNaN(n) ? 0 : unit === 'sack' ? n * (rice?.sackKg ?? 25) : n;

  const save = () => {
    if (!rice) return showAlert('Pick a rice', 'Choose which rice arrived.');
    if (kilos <= 0) return showAlert('Enter a quantity', 'How many sacks or kilos arrived?');
    addStock(rice.id, kilos);
    router.back();
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: isIOS ? 20 : 24, gap: 18, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
      <View>
        <SectionLabel>Which rice arrived?</SectionLabel>
        {rices.length === 0 ? (
          <Text style={{ color: colors.muted }}>You don't have any rice varieties yet. Add one below.</Text>
        ) : (
          <Card style={{ padding: 0, backgroundColor: isIOS ? colors.card : 'transparent' }}>
            {rices.map((r, i) => {
              const on = r.id === riceId;
              return (
                <Pressable
                  key={r.id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  onPress={() => setRiceId(r.id)}
                  style={[s.row, i < rices.length - 1 && isIOS && s.divider]}
                >
                  <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? colors.green : colors.muted} />
                  <Text style={{ flex: 1, fontSize: 16, fontWeight: on ? '700' : '500', color: colors.ink }}>{r.name}</Text>
                  <Text style={{ fontSize: 14, color: colors.muted }}>{kg(r.stockKg)} now</Text>
                </Pressable>
              );
            })}
          </Card>
        )}
      </View>

      {rice ? (
        <View style={{ gap: 12 }}>
          <SectionLabel>How much?</SectionLabel>
          <Segmented
            options={[
              { value: 'sack', label: `Sacks (${rice.sackKg} kg)` },
              { value: 'kg', label: 'Kilos' },
            ]}
            value={unit}
            onChange={setUnit}
          />
          <View style={[s.qtyBox, { borderRadius: radius.field }]}>
            <TextInput
              value={qty}
              onChangeText={setQty}
              keyboardType="decimal-pad"
              selectTextOnFocus
              accessibilityLabel={unit === 'sack' ? 'Number of sacks' : 'Kilos'}
              style={{ fontSize: 28, fontWeight: '800', color: colors.ink, minWidth: 50, textAlign: 'center' }}
            />
            <Text style={{ fontSize: 17, fontWeight: '600', color: colors.muted }}>{unit === 'sack' ? (n === 1 ? 'sack' : 'sacks') : 'kg'}</Text>
          </View>
          <Text style={{ fontSize: 14, color: colors.muted, textAlign: 'center' }}>
            {rice.name}: {kg(rice.stockKg)} → <Text style={{ fontWeight: '700', color: colors.ink }}>{kg(rice.stockKg + kilos)}</Text>
          </Text>
          <Button title="Add to stock" onPress={save} />
        </View>
      ) : null}

      <Button title="Add a new rice variety" kind="text" icon="add-circle-outline" onPress={() => router.replace('/rice/new')} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, minHeight: 52 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
  qtyBox: {
    height: 64,
    borderWidth: isIOS ? 1 : 2,
    borderColor: isIOS ? colors.line : colors.green,
    backgroundColor: isIOS ? colors.card : 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
