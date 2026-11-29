import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar, Card, Empty, Segmented, styles as ui } from '@/components/ui';
import { dayDate, peso, pesoShort } from '@/lib/format';
import { useStore } from '@/lib/store';
import { colors, isIOS, radius } from '@/lib/theme';

type Filter = 'all' | 'overdue' | 'paid';

export default function Utang() {
  const insets = useSafeAreaInsets();
  const { summaries } = useStore();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const owing = summaries.filter((c) => c.balance > 0);
  const total = owing.reduce((s, c) => s + c.balance, 0);
  const overdueCount = owing.filter((c) => c.overdue).length;

  const list = useMemo(() => {
    const query = q.trim().toLowerCase();
    return summaries
      .filter((c) => (filter === 'all' ? c.balance > 0 : filter === 'overdue' ? c.overdue : c.balance <= 0))
      .filter((c) => !query || c.name.toLowerCase().includes(query));
  }, [summaries, q, filter]);

  const addUtang = () => router.push({ pathname: '/sell', params: { mode: 'utang' } });

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: isIOS ? 20 : 16, paddingBottom: 120, gap: 12 }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={s.title}>Utang</Text>
          {isIOS ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Add utang" onPress={addUtang} style={{ padding: 8 }}>
              <Ionicons name="add" size={30} color={colors.green} />
            </Pressable>
          ) : null}
        </View>

        <View style={[s.search, { borderRadius: isIOS ? 10 : 28, height: isIOS ? 40 : 56 }]}>
          <Ionicons name="search" size={20} color={colors.muted} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="Search customer"
            placeholderTextColor="#8A928E"
            accessibilityLabel="Search customer"
            style={{ flex: 1, fontSize: 16, color: colors.ink }}
          />
        </View>

        <View style={[s.total, { borderRadius: radius.card }]}>
          <View>
            <Text style={{ fontSize: 13, fontWeight: '600', color: colors.orange }}>Total unpaid</Text>
            <Text style={{ fontSize: 24, fontWeight: '800', color: colors.ink }}>{peso(total)}</Text>
          </View>
          <Text style={{ fontSize: 13, color: '#5A3A26', textAlign: 'right' }}>
            {owing.length} {owing.length === 1 ? 'customer' : 'customers'}
            {'\n'}
            {overdueCount} overdue
          </Text>
        </View>

        <Segmented
          options={[
            { value: 'all', label: 'Owing' },
            { value: 'overdue', label: 'Overdue' },
            { value: 'paid', label: 'Paid' },
          ]}
          value={filter}
          onChange={setFilter}
        />

        {list.length === 0 ? (
          <Empty
            icon="document-text-outline"
            title={filter === 'paid' ? 'No paid-up customers' : filter === 'overdue' ? 'Nothing overdue' : 'No utang yet'}
            body={filter === 'all' ? 'Record an utang sale and the customer shows up here.' : 'Nice — nothing to chase here.'}
          />
        ) : (
          <Card style={{ padding: 0, backgroundColor: isIOS ? colors.card : 'transparent' }}>
            {list.map((c, i) => {
              const due = c.reminder ? new Date(c.reminder.dueDate) : undefined;
              const note = c.balance <= 0
                ? 'Fully paid'
                : c.overdue && due
                  ? `Overdue · was due ${dayDate(due)}`
                  : due
                    ? `Due ${dayDate(due)}`
                    : 'No due date set';
              return (
                <Pressable
                  key={c.id}
                  accessibilityRole="button"
                  onPress={() => router.push(`/customer/${c.id}`)}
                  style={[ui.row, i < list.length - 1 && ui.rowDivider]}
                >
                  <Avatar name={c.name} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={ui.rowTitle} numberOfLines={1}>{c.name}</Text>
                    <Text style={[ui.rowSub, c.overdue && { color: colors.red, fontWeight: '600' }]}>{note}</Text>
                  </View>
                  <Text style={ui.amount}>{pesoShort(Math.max(c.balance, 0))}</Text>
                  {isIOS ? <Ionicons name="chevron-forward" size={16} color="#9AA29D" /> : null}
                </Pressable>
              );
            })}
          </Card>
        )}
      </ScrollView>

      {!isIOS ? (
        <Pressable accessibilityRole="button" onPress={addUtang} style={s.fab}>
          <Ionicons name="add" size={24} color={colors.greenInk} />
          <Text style={{ fontSize: 15, fontWeight: '600', color: colors.greenInk }}>Add utang</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  title: { fontSize: isIOS ? 34 : 24, fontWeight: isIOS ? '800' : '600', color: colors.ink },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, backgroundColor: isIOS ? colors.chip : '#E6EBE4' },
  total: { backgroundColor: colors.orangeSoft, padding: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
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
