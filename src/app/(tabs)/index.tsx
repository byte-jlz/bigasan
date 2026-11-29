import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar, Button, Card, Empty, Tag, styles as ui } from '@/components/ui';
import { isSameDay, kg, longDay, peso, pesoShort, relativeDate } from '@/lib/format';
import { useStore } from '@/lib/store';
import { colors, isIOS, radius } from '@/lib/theme';

export default function Home() {
  const insets = useSafeAreaInsets();
  const { txns, customers, summaries, rices, pendingUploads } = useStore();
  const today = new Date();

  const stats = useMemo(() => {
    const todays = txns.filter((t) => t.kind === 'sale' && t.riceId && isSameDay(new Date(t.date), today));
    return {
      total: todays.reduce((s, t) => s + t.amount, 0),
      cash: todays.filter((t) => t.paidWith === 'cash').reduce((s, t) => s + t.amount, 0),
      kilos: todays.reduce((s, t) => s + (t.kg ?? 0), 0),
      count: todays.length,
    };
  }, [txns]);

  const owing = summaries.filter((s) => s.balance > 0);
  const totalUtang = owing.reduce((s, c) => s + c.balance, 0);
  const overdue = owing.filter((c) => c.overdue).length;
  const recent = txns.filter((t) => t.kind === 'sale' && t.riceId).slice(0, 6);
  const lowStock = rices.filter((r) => r.stockKg > 0 && r.stockKg < r.sackKg);
  const nameOf = (id?: string) => customers.find((c) => c.id === id)?.name ?? 'Walk-in customer';

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + (isIOS ? 12 : 8), paddingHorizontal: isIOS ? 20 : 16, paddingBottom: 120, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <View>
            <Text style={s.date}>{isIOS ? longDay(today).toUpperCase() : longDay(today)}</Text>
            <Text style={s.title}>Bigasan</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Account" onPress={() => router.push('/account')} style={s.accountBtn}>
            <Ionicons name="person" size={22} color={colors.ink} />
          </Pressable>
        </View>

        <View style={[s.hero, { borderRadius: radius.card + 2 }]}>
          <Text style={s.heroLabel}>Today's sales</Text>
          <Text style={s.heroAmount}>{peso(stats.total)}</Text>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Text style={s.heroPill}>{kg(stats.kilos)} sold</Text>
            <Text style={s.heroPill}>{stats.count} {stats.count === 1 ? 'sale' : 'sales'}</Text>
            <Text style={s.heroPill}>{pesoShort(stats.cash)} cash</Text>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/utang')}
          style={[s.debt, { borderRadius: radius.card }]}
        >
          <View style={{ gap: 4 }}>
            <Text style={{ fontSize: 14, fontWeight: '600', color: colors.orange }}>Unpaid utang</Text>
            <Text style={{ fontSize: 26, fontWeight: '800', color: colors.ink }}>{peso(totalUtang)}</Text>
            <Text style={{ fontSize: 13, color: '#5A3A26' }}>
              {owing.length} {owing.length === 1 ? 'customer' : 'customers'}
              {overdue ? ` · ${overdue} overdue` : ''}
            </Text>
          </View>
          <Ionicons name={isIOS ? 'chevron-forward' : 'arrow-forward'} size={22} color="#5A3A26" />
        </Pressable>

        {pendingUploads > 0 ? (
          <View style={[s.notice, { borderRadius: radius.card, backgroundColor: '#EEF3FA' }]}>
            <Ionicons name="cloud-offline-outline" size={20} color="#23415F" />
            <Text style={{ flex: 1, fontSize: 14, color: '#23415F' }}>
              {pendingUploads} {pendingUploads === 1 ? 'change is' : 'changes are'} saved on this phone and will upload when the internet is back.
            </Text>
          </View>
        ) : null}

        {lowStock.length > 0 ? (
          <Pressable onPress={() => router.push('/stock')} style={[s.notice, { borderRadius: radius.card }]}>
            <Ionicons name="alert-circle" size={20} color={colors.orange} />
            <Text style={{ flex: 1, fontSize: 14, color: colors.ink }}>
              Low stock: {lowStock.map((r) => `${r.name} (${kg(r.stockKg)})`).join(', ')}
            </Text>
          </Pressable>
        ) : null}

        {isIOS ? (
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Button title="New sale" icon="add" onPress={() => router.push('/sell')} style={{ flex: 1 }} />
            <Button title="Record payment" kind="soft" onPress={() => router.push('/utang')} style={{ flex: 1, paddingHorizontal: 8 }} />
          </View>
        ) : null}

        <Text style={s.h2}>Recent sales</Text>
        {recent.length === 0 ? (
          <Empty icon="bag-handle-outline" title="No sales yet" body="Tap New sale to record your first one." />
        ) : (
          <Card style={{ padding: 0, backgroundColor: isIOS ? colors.card : 'transparent' }}>
            {recent.map((t, i) => (
              <View key={t.id} style={[ui.row, i < recent.length - 1 && ui.rowDivider]}>
                <Avatar name={nameOf(t.customerId)} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={ui.rowTitle} numberOfLines={1}>{nameOf(t.customerId)}</Text>
                  <Text style={ui.rowSub} numberOfLines={1}>
                    {t.riceName} · {kg(t.kg ?? 0)} · {relativeDate(t.date)}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text style={ui.amount}>{pesoShort(t.amount)}</Text>
                  <Tag label={t.paidWith === 'utang' ? 'UTANG' : 'CASH'} tone={t.paidWith === 'utang' ? 'utang' : 'cash'} />
                </View>
              </View>
            ))}
          </Card>
        )}
      </ScrollView>

      {!isIOS ? (
        <Pressable accessibilityRole="button" onPress={() => router.push('/sell')} style={s.fab}>
          <Ionicons name="add" size={24} color={colors.greenInk} />
          <Text style={{ fontSize: 15, fontWeight: '600', color: colors.greenInk }}>New sale</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  date: { fontSize: isIOS ? 13 : 14, fontWeight: isIOS ? '600' : '500', color: colors.muted, letterSpacing: isIOS ? 0.5 : 0 },
  title: { fontSize: isIOS ? 34 : 24, fontWeight: isIOS ? '800' : '600', color: colors.ink, letterSpacing: isIOS ? -0.5 : 0 },
  accountBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: isIOS ? '#E3E7E1' : '#E6EBE4', alignItems: 'center', justifyContent: 'center' },
  hero: { backgroundColor: colors.green, padding: 20, gap: 10 },
  heroLabel: { color: '#FFFFFF', fontSize: 14, fontWeight: '600', opacity: 0.9 },
  heroAmount: { color: '#FFFFFF', fontSize: 36, fontWeight: '800', letterSpacing: -0.5 },
  heroPill: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    overflow: 'hidden',
  },
  debt: {
    backgroundColor: isIOS ? colors.card : colors.orangeSoft,
    borderWidth: isIOS ? 1 : 0,
    borderColor: colors.line,
    padding: 16,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  notice: { flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: colors.orangeSoft, padding: 12 },
  h2: { fontSize: isIOS ? 20 : 16, fontWeight: isIOS ? '700' : '600', color: colors.ink, marginTop: 6 },
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    height: 56,
    paddingLeft: 16,
    paddingRight: 20,
    borderRadius: 16,
    backgroundColor: colors.greenTonal,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    elevation: 4,
  },
});
