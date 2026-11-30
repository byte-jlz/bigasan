import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DateField } from '@/components/date-field';
import { Card, Chip, Empty, Segmented } from '@/components/ui';
import { addDays, kg, peso, startOfDay } from '@/lib/format';
import { buildReport, rangeFor, rangeLabel, type Period } from '@/lib/report';
import { useStore } from '@/lib/store';
import { colors, isIOS, radius } from '@/lib/theme';

const PERIODS: { value: Period; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'custom', label: 'Custom' },
];

export default function Reports() {
  const insets = useSafeAreaInsets();
  const { txns } = useStore();
  const today = startOfDay(new Date());
  const [period, setPeriod] = useState<Period>('week');
  const [from, setFrom] = useState(addDays(today, -6));
  const [to, setTo] = useState(today);

  const range = useMemo(() => rangeFor(period, new Date(), { from, to }), [period, from, to]);
  const report = useMemo(() => buildReport(txns, period, range), [txns, period, range]);
  const maxBar = Math.max(...report.bars.map((b) => b.value), 1);
  const maxRice = Math.max(...report.byRice.map((r) => r.amount), 1);
  const manyBars = report.bars.length > 12;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: isIOS ? 20 : 16, paddingBottom: 40, gap: 12 }}
    >
      <Text accessibilityRole="header" style={s.title}>Sales report</Text>

      {isIOS ? (
        <Segmented options={PERIODS} value={period} onChange={setPeriod} />
      ) : (
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {PERIODS.map((p) => (
            <Chip key={p.value} label={p.label} on={period === p.value} onPress={() => setPeriod(p.value)} />
          ))}
        </View>
      )}

      {period === 'custom' ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <DateField label="From" value={from} max={today} onChange={setFrom} />
          <DateField label="To" value={to} max={today} onChange={setTo} />
        </View>
      ) : null}

      <Text style={{ fontSize: 13, color: colors.muted, paddingLeft: 2 }}>{rangeLabel(period, range)}</Text>

      <View style={[s.hero, { borderRadius: radius.card }]}>
        <Text style={s.heroLabel}>Total sales</Text>
        <Text style={s.heroAmount}>{peso(report.total)}</Text>
        <Text style={s.heroSub}>
          {kg(report.kilos)} sold · {report.count} {report.count === 1 ? 'sale' : 'sales'}
        </Text>
      </View>

      <View style={s.grid}>
        <Tile label="Cash sales" value={report.cash} />
        <Tile label="Utang given" value={report.utang} tone="utang" />
        <Tile label="Utang paid back" value={report.paidBack} tone="paid" />
        <Tile label="Cash collected" value={report.collected} tone="strong" />
      </View>

      {report.count === 0 && report.paidBack === 0 ? (
        <Empty icon="bar-chart-outline" title="No sales in this period" body="Pick another period, or record a sale in the Sell tab." />
      ) : (
        <>
          <Card style={{ gap: 10, paddingVertical: 12 }}>
            <Text style={s.cardTitle}>{report.barTitle}</Text>
            <View style={{ height: 96, flexDirection: 'row', alignItems: 'flex-end', gap: manyBars ? 2 : 6 }} accessibilityLabel={`${report.barTitle} chart`}>
              {report.bars.map((b, i) => (
                <View key={i} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                  <View
                    style={{
                      width: '100%',
                      height: Math.max(b.value > 0 ? 4 : 2, Math.round((b.value / maxBar) * 72)),
                      backgroundColor: b.value > 0 ? colors.green : colors.lineSoft,
                      borderTopLeftRadius: 4,
                      borderTopRightRadius: 4,
                      borderBottomLeftRadius: 2,
                      borderBottomRightRadius: 2,
                    }}
                  />
                  {/* With many bars, label every few so the text fits */}
                  <Text numberOfLines={1} style={{ fontSize: 10, color: colors.muted }}>
                    {!manyBars || i % 5 === 0 || i === report.bars.length - 1 ? b.label : ' '}
                  </Text>
                </View>
              ))}
            </View>
          </Card>

          <Card style={{ paddingVertical: 8, gap: 2 }}>
            <Text style={[s.cardTitle, { paddingVertical: 4 }]}>By rice</Text>
            {report.byRice.length === 0 ? <Text style={{ color: colors.muted, paddingVertical: 6 }}>No rice sold in this period.</Text> : null}
            {report.byRice.map((r) => (
              <View key={r.name} style={{ paddingVertical: 6, gap: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: colors.ink, flexShrink: 1 }}>{r.name}</Text>
                  <Text style={{ fontSize: 14, color: colors.ink }}>
                    <Text style={{ color: colors.muted }}>{kg(r.kilos)} · </Text>
                    <Text style={{ fontWeight: '700' }}>{peso(r.amount)}</Text>
                  </Text>
                </View>
                <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.lineSoft }}>
                  <View style={{ height: 6, borderRadius: 3, width: `${Math.round((r.amount / maxRice) * 100)}%`, backgroundColor: colors.green }} />
                </View>
              </View>
            ))}
          </Card>
        </>
      )}

      <Text style={{ fontSize: 12, color: colors.muted, textAlign: 'center' }}>
        Cash collected = cash sales + utang paid back in this period.
      </Text>
    </ScrollView>
  );
}

function Tile({ label, value, tone }: { label: string; value: number; tone?: 'utang' | 'paid' | 'strong' }) {
  const bg = tone === 'strong' ? (isIOS ? colors.greenSoft : colors.greenTonal) : tone === 'utang' && !isIOS ? colors.orangeSoft : colors.card;
  const labelColor = tone === 'utang' ? colors.orange : tone === 'paid' ? colors.paid : tone === 'strong' ? colors.greenInk : colors.muted;
  return (
    <View style={[s.tile, { backgroundColor: bg, borderWidth: isIOS && tone !== 'strong' ? 1 : 0 }]}>
      <Text style={{ fontSize: 12, fontWeight: '600', color: labelColor }}>{label}</Text>
      <Text style={{ fontSize: 17, fontWeight: '800', color: tone === 'strong' ? colors.greenInk : colors.ink }}>{peso(value)}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  title: { fontSize: isIOS ? 32 : 24, fontWeight: isIOS ? '800' : '600', color: colors.ink, letterSpacing: isIOS ? -0.5 : 0 },
  hero: { backgroundColor: colors.green, padding: 18, gap: 6 },
  heroLabel: { color: '#FFFFFF', fontSize: 13, fontWeight: '600', opacity: 0.9 },
  heroAmount: { color: '#FFFFFF', fontSize: 32, fontWeight: '800', letterSpacing: -0.5 },
  heroSub: { color: '#FFFFFF', fontSize: 13, fontWeight: '500' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { flexGrow: 1, flexBasis: '45%', borderRadius: isIOS ? 14 : 16, borderColor: colors.line, paddingHorizontal: 12, paddingVertical: 10, gap: 2 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: colors.ink },
});
