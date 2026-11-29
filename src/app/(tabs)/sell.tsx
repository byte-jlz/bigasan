import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { showAlert } from '@/lib/dialog';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Empty, Field, Segmented, SectionLabel } from '@/components/ui';
import { kg, parseAmount, peso } from '@/lib/format';
import { priceFor, useStore } from '@/lib/store';
import { colors, isIOS, radius } from '@/lib/theme';

export default function Sell() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ mode?: string; customerId?: string }>();
  const { rices, customers, addSale } = useStore();

  const [riceId, setRiceId] = useState<string | undefined>(rices[0]?.id);
  const [unit, setUnit] = useState<'kg' | 'sack'>('kg');
  const [qty, setQty] = useState('1');
  const [paidWith, setPaidWith] = useState<'cash' | 'utang'>('cash');
  const [customerName, setCustomerName] = useState('');
  const [customerId, setCustomerId] = useState<string | undefined>();
  const [received, setReceived] = useState('');

  // Opened from "Add utang" on the Utang tab or a customer's page
  useEffect(() => {
    if (params.mode === 'utang') setPaidWith('utang');
    if (params.customerId) {
      const c = customers.find((x) => x.id === params.customerId);
      if (c) {
        setCustomerId(c.id);
        setCustomerName(c.name);
      }
    }
  }, [params.mode, params.customerId]);

  const rice = rices.find((r) => r.id === riceId) ?? rices[0];
  const qtyNum = parseAmount(qty);
  const kilos = isNaN(qtyNum) ? 0 : unit === 'sack' ? qtyNum * (rice?.sackKg ?? 25) : qtyNum;
  const price = rice ? priceFor(rice, paidWith) : 0;
  const total = Math.round(kilos * price * 100) / 100;

  // POS: cash handed over → change (sukli) or how much is still short (kulang)
  const receivedNum = parseAmount(received);
  const hasReceived = paidWith === 'cash' && !isNaN(receivedNum) && receivedNum > 0;
  const change = hasReceived ? Math.round((receivedNum - total) * 100) / 100 : 0;
  const bills: { label: string; value: number }[] = [
    { label: 'Exact', value: total },
    { label: '₱100', value: 100 },
    { label: '₱200', value: 200 },
    { label: '₱500', value: 500 },
    { label: '₱1,000', value: 1000 },
  ];

  const suggestions = useMemo(() => {
    const q = customerName.trim().toLowerCase();
    if (!q || customerId) return [];
    return customers.filter((c) => c.name.toLowerCase().includes(q)).slice(0, 4);
  }, [customerName, customerId, customers]);

  const step = (d: number) => {
    const n = isNaN(qtyNum) ? 0 : qtyNum;
    const next = Math.max(0, Math.round((n + d) * 100) / 100);
    setQty(String(next));
  };

  const save = () => {
    if (!rice) return;
    if (kilos <= 0) return showAlert('Enter a quantity', 'How many kilos or sacks did you sell?');
    if (paidWith === 'utang' && !customerName.trim())
      return showAlert('Who owes this?', 'Type the customer name for an utang sale.');
    if (hasReceived && change < 0)
      return showAlert('Kulang pa', `The customer still needs to pay ${peso(-change)}. Check the cash received.`);
    addSale({
      riceId: rice.id,
      kg: kilos,
      paidWith,
      cashReceived: hasReceived ? receivedNum : undefined,
      customerId,
      customerName: customerName.trim() || undefined,
    });
    const who = customerName.trim();
    showAlert(
      paidWith === 'cash' && hasReceived ? `Sukli: ${peso(change)}` : 'Sale saved',
      `${kg(kilos)} ${rice.name} · ${peso(total)}${paidWith === 'utang' ? ` added to ${who}'s utang` : ' paid in cash'}.`,
    );
    setReceived('');
    setQty('1');
    setUnit('kg');
    setPaidWith('cash');
    setCustomerName('');
    setCustomerId(undefined);
    router.setParams({ mode: undefined, customerId: undefined });
  };

  if (rices.length === 0) {
    return (
      <View style={{ flex: 1, paddingTop: insets.top + 40, backgroundColor: colors.bg }}>
        <Empty icon="cube-outline" title="No rice varieties yet" body="Add the rice you sell in the Stock tab first." />
        <Button title="Go to Stock" onPress={() => router.push('/stock')} style={{ marginHorizontal: 40 }} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior={isIOS ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: isIOS ? 20 : 16, paddingBottom: 24, gap: 20 }}
      >
        <Text style={s.title}>New sale</Text>

        <View>
          <SectionLabel>Rice variety</SectionLabel>
          <View style={s.grid}>
            {rices.map((r) => {
              const on = r.id === rice?.id;
              return (
                <Pressable
                  key={r.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  onPress={() => setRiceId(r.id)}
                  style={[s.rice, on ? s.riceOn : s.riceOff]}
                >
                  <Text style={[s.riceName, on && { fontWeight: '700' }]}>{r.name}</Text>
                  <Text style={[s.ricePrice, on && { color: colors.greenDark }]}>
                    <Text style={paidWith === 'cash' && { fontWeight: '700' }}>Cash ₱{r.cashPrice}</Text>
                    {'  ·  '}
                    <Text style={paidWith === 'utang' && { fontWeight: '700', color: colors.orange }}>Utang ₱{r.utangPrice}</Text>
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View>
          <SectionLabel>Quantity</SectionLabel>
          <View style={{ gap: 12 }}>
            <Segmented
              options={[
                { value: 'kg', label: 'Kilo' },
                { value: 'sack', label: `Sack (${rice?.sackKg ?? 25} kg)` },
              ]}
              value={unit}
              onChange={setUnit}
            />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Pressable accessibilityRole="button" accessibilityLabel="Less" onPress={() => step(-1)} style={s.stepBtn}>
                <Ionicons name="remove" size={24} color={colors.ink} />
              </Pressable>
              <View style={[s.qtyBox, { borderRadius: radius.field }]}>
                <TextInput
                  value={qty}
                  onChangeText={setQty}
                  keyboardType="decimal-pad"
                  accessibilityLabel={unit === 'kg' ? 'Kilos' : 'Sacks'}
                  style={s.qtyInput}
                  selectTextOnFocus
                />
                <Text style={s.qtyUnit}>{unit === 'kg' ? 'kg' : qtyNum === 1 ? 'sack' : 'sacks'}</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="More" onPress={() => step(1)} style={s.stepBtn}>
                <Ionicons name="add" size={24} color={colors.ink} />
              </Pressable>
            </View>
            {rice && rice.stockKg - kilos < 0 ? (
              <Text style={{ fontSize: 13, color: colors.orange }}>
                Stock shows {kg(Math.max(rice.stockKg, 0))} of {rice.name}. Update it in the Stock tab.
              </Text>
            ) : null}
          </View>
        </View>

        <View>
          <SectionLabel>Payment</SectionLabel>
          <View style={{ gap: 10 }}>
            <Segmented
              options={[
                { value: 'cash', label: 'Cash' },
                { value: 'utang', label: 'Utang (pay later)' },
              ]}
              value={paidWith}
              onChange={setPaidWith}
              activeColor={paidWith === 'utang' ? colors.orange : undefined}
            />
            {paidWith === 'cash' ? (
              <View style={{ gap: 8 }}>
                <View style={[s.cashBox, { borderRadius: radius.field }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: colors.green }}>Cash received</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Text style={s.cashText}>₱</Text>
                      <TextInput
                        value={received}
                        onChangeText={setReceived}
                        placeholder="0.00"
                        placeholderTextColor="#9AA29D"
                        keyboardType="decimal-pad"
                        accessibilityLabel="Cash received"
                        style={[s.cashText, { flex: 1, paddingVertical: 2 }]}
                      />
                    </View>
                  </View>
                  {received ? (
                    <Pressable accessibilityRole="button" accessibilityLabel="Clear cash received" onPress={() => setReceived('')} style={{ padding: 10 }}>
                      <Ionicons name="close-circle" size={24} color={colors.muted} />
                    </Pressable>
                  ) : null}
                </View>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {bills.map((b) => {
                    const on = hasReceived && receivedNum === b.value;
                    return (
                      <Pressable
                        key={b.label}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                        onPress={() => setReceived(String(b.value))}
                        style={[s.bill, on && s.billOn]}
                      >
                        <Text style={[s.billText, on && { color: isIOS ? colors.greenDark : colors.greenInk, fontWeight: '700' }]}>{b.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}
            <Field
              label={paidWith === 'utang' ? 'Customer (required)' : 'Customer (optional)'}
              value={customerName}
              onChangeText={(t) => {
                setCustomerName(t);
                setCustomerId(undefined);
              }}
              placeholder="e.g. Mang Tonyo"
              autoCapitalize="words"
            />
            {suggestions.map((c) => (
              <Pressable
                key={c.id}
                onPress={() => {
                  setCustomerId(c.id);
                  setCustomerName(c.name);
                }}
                style={s.suggest}
              >
                <Ionicons name="person-circle-outline" size={20} color={colors.muted} />
                <Text style={{ fontSize: 15, color: colors.ink }}>{c.name}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>

      <View style={s.footer}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <Text style={{ fontSize: 13, color: colors.muted, flex: 1 }}>
            {kg(kilos)} × ₱{price} ({paidWith === 'utang' ? 'utang price' : 'cash price'})
          </Text>
          <Text style={{ fontSize: hasReceived ? 17 : 24, fontWeight: '800', color: colors.ink }}>Total {peso(total)}</Text>
        </View>
        {hasReceived && change >= 0 ? (
          <View style={[s.changeBox, { backgroundColor: isIOS ? colors.greenSoft : colors.greenTonal }]}>
            <Text style={[s.changeLabel, { color: colors.greenInk }]}>Change (sukli)</Text>
            <Text style={[s.changeAmount, { color: colors.greenInk }]}>{peso(change)}</Text>
          </View>
        ) : null}
        {hasReceived && change < 0 ? (
          <View style={[s.changeBox, { backgroundColor: colors.orangeSoft }]}>
            <Text style={[s.changeLabel, { color: colors.orangeDark }]}>Kulang (short)</Text>
            <Text style={[s.changeAmount, { color: colors.orangeDark }]}>{peso(-change)}</Text>
          </View>
        ) : null}
        {paidWith === 'utang' && customerName.trim() ? (
          <Text style={{ fontSize: 14, color: colors.orangeDark }}>Will be added to {customerName.trim()}'s utang</Text>
        ) : null}
        <Button title="Save sale" onPress={save} />
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  title: { fontSize: isIOS ? 34 : 24, fontWeight: isIOS ? '800' : '600', color: colors.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  rice: { width: '48%', flexGrow: 1, minHeight: 64, borderRadius: isIOS ? 14 : 16, paddingHorizontal: 14, justifyContent: 'center', gap: 2 },
  riceOn: isIOS
    ? { borderWidth: 2, borderColor: colors.green, backgroundColor: colors.greenSoft }
    : { backgroundColor: colors.greenTonal },
  riceOff: { borderWidth: 1, borderColor: isIOS ? '#DDE1DB' : '#C3CAC1', backgroundColor: isIOS ? colors.card : 'transparent' },
  riceName: { fontSize: 15, fontWeight: '600', color: colors.ink },
  ricePrice: { fontSize: 13, color: colors.muted },
  stepBtn: {
    width: 48,
    height: 48,
    borderRadius: isIOS ? 24 : 12,
    backgroundColor: isIOS ? colors.lineSoft : 'transparent',
    borderWidth: isIOS ? 0 : 1,
    borderColor: '#C3CAC1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyBox: {
    flex: 1,
    height: 56,
    borderWidth: isIOS ? 1 : 2,
    borderColor: isIOS ? colors.line : colors.green,
    backgroundColor: isIOS ? colors.card : 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  qtyInput: { fontSize: 26, fontWeight: '800', color: colors.ink, minWidth: 40, textAlign: 'center' },
  qtyUnit: { fontSize: 17, fontWeight: '600', color: colors.muted },
  suggest: { flexDirection: 'row', gap: 8, alignItems: 'center', paddingVertical: 10, paddingHorizontal: 12, backgroundColor: colors.card, borderRadius: 10 },
  footer: {
    gap: 10,
    paddingHorizontal: isIOS ? 20 : 16,
    paddingTop: 12,
    paddingBottom: 14,
    backgroundColor: isIOS ? colors.card : '#EDF1EB',
    borderTopWidth: isIOS ? 1 : 0,
    borderTopColor: '#DDE1DB',
  },
  cashBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.green,
    backgroundColor: isIOS ? colors.card : 'transparent',
    paddingLeft: 14,
    paddingRight: 4,
    paddingVertical: 6,
  },
  cashText: { fontSize: 26, fontWeight: '800', color: colors.ink },
  bill: {
    flex: 1,
    height: 40,
    borderRadius: isIOS ? 10 : 8,
    borderWidth: 1,
    borderColor: isIOS ? '#DDE1DB' : '#C3CAC1',
    backgroundColor: isIOS ? colors.card : 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  billOn: isIOS
    ? { borderWidth: 2, borderColor: colors.green, backgroundColor: colors.greenSoft }
    : { borderColor: colors.greenTonal, backgroundColor: colors.greenTonal },
  billText: { fontSize: 13, fontWeight: '600', color: colors.ink },
  changeBox: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderRadius: isIOS ? 12 : 16, paddingHorizontal: 14, paddingVertical: 8 },
  changeLabel: { fontSize: 16, fontWeight: '700' },
  changeAmount: { fontSize: 28, fontWeight: '800' },
});
