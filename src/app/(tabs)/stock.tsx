import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, Empty, styles as ui } from '@/components/ui';
import { kg } from '@/lib/format';
import { useStore } from '@/lib/store';
import { colors, isIOS } from '@/lib/theme';

export default function Stock() {
  const insets = useSafeAreaInsets();
  const { rices, addStock } = useStore();

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
    <ScrollView
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: isIOS ? 20 : 16, paddingBottom: 110, gap: 14 }}
    >
      <Text style={s.title}>Stock</Text>
      <Text style={{ fontSize: 14, color: colors.muted }}>
        Set your prices here. Stock goes down by itself every time you record a sale.
      </Text>

      {rices.length === 0 ? (
        <Empty icon="cube-outline" title="No rice varieties" body="Tap Add stock, then 'Add a new rice variety'." />
      ) : (
        rices.map((r) => {
          const low = r.stockKg < r.sackKg;
          return (
            <Card key={r.id} style={{ gap: 12 }}>
              <Pressable accessibilityRole="button" onPress={() => router.push(`/rice/${r.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={ui.rowTitle}>{r.name}</Text>
                  <Text style={ui.rowSub}>Cash ₱{r.cashPrice} · Utang ₱{r.utangPrice} per kg</Text>
                  <Text style={ui.rowSub}>1 sack = {r.sackKg} kg</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[ui.amount, low && { color: colors.orange }]}>{kg(r.stockKg)}</Text>
                  <Text style={{ fontSize: 12, color: low ? colors.orange : colors.muted }}>{low ? 'Low stock' : 'in stock'}</Text>
                </View>
                <Ionicons name="create-outline" size={20} color={colors.muted} />
              </Pressable>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Button title={`+1 sack`} kind="soft" onPress={() => addStock(r.id, r.sackKg)} style={{ flex: 1, height: 40 }} />
                <Button title="+10 kg" kind="soft" onPress={() => addStock(r.id, 10)} style={{ flex: 1, height: 40 }} />
              </View>
            </Card>
          );
        })
      )}
    </ScrollView>

      {/* Floating "Add stock" just above the tab bar, easy to reach with your thumb */}
      <Pressable accessibilityRole="button" onPress={() => router.push('/restock')} style={[s.fab, isIOS ? s.fabIOS : s.fabAndroid]}>
        <Ionicons name="add" size={isIOS ? 20 : 24} color={isIOS ? '#FFFFFF' : colors.greenInk} />
        <Text style={{ fontSize: isIOS ? 16 : 15, fontWeight: isIOS ? '700' : '600', color: isIOS ? '#FFFFFF' : colors.greenInk }}>Add stock</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  title: { fontSize: isIOS ? 34 : 24, fontWeight: isIOS ? '800' : '600', color: colors.ink },
  fab: { position: 'absolute', bottom: 16, flexDirection: 'row', alignItems: 'center', gap: 8 },
  fabIOS: {
    right: 20,
    height: 52,
    paddingLeft: 18,
    paddingRight: 22,
    borderRadius: 26,
    backgroundColor: colors.green,
    shadowColor: '#17201C',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
  },
  fabAndroid: { right: 16, height: 56, paddingLeft: 16, paddingRight: 20, borderRadius: 16, backgroundColor: colors.greenTonal, elevation: 4 },
});
