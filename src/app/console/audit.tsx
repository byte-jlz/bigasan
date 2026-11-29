import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Notice, Panel, Pill, Segment, WebButton, c } from '@/components/console-ui';
import { auth, type AuditEvent, type AuditKind } from '@/lib/backend';
import { relativeDate, startOfDay } from '@/lib/format';
import { colors } from '@/lib/theme';

const LABEL: Record<AuditKind, string> = {
  signin: 'Signed in',
  signin_failed: 'Failed sign-in',
  signout: 'Signed out',
  user_created: 'User created',
  password_changed: 'Password changed',
  password_reset: 'Password reset',
  user_disabled: 'User disabled',
  user_enabled: 'User enabled',
};

const TONE: Record<AuditKind, 'green' | 'red' | 'blue' | 'orange' | 'gray'> = {
  signin: 'green',
  signin_failed: 'red',
  signout: 'gray',
  user_created: 'blue',
  password_changed: 'blue',
  password_reset: 'orange',
  user_disabled: 'orange',
  user_enabled: 'blue',
};

type EventFilter = 'all' | 'signins' | 'failed' | 'changes' | 'resets';
const FILTERS: { value: EventFilter; label: string; kinds?: AuditKind[] }[] = [
  { value: 'all', label: 'All events' },
  { value: 'signins', label: 'Sign-ins', kinds: ['signin', 'signout'] },
  { value: 'failed', label: 'Failed sign-ins', kinds: ['signin_failed'] },
  { value: 'changes', label: 'User changes', kinds: ['user_created', 'user_disabled', 'user_enabled', 'password_changed'] },
  { value: 'resets', label: 'Password resets', kinds: ['password_reset'] },
];

type Range = 'today' | '7' | '30' | 'all';

function csvCell(v: string) {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

function downloadCSV(rows: AuditEvent[]) {
  const header = ['Time', 'Done by', 'Event', 'Details', 'Device'];
  const lines = rows.map((r) => [new Date(r.at).toLocaleString('en-PH'), `@${r.actor}`, LABEL[r.kind], r.detail, r.device].map(csvCell).join(','));
  const csv = [header.join(','), ...lines].join('\n');
  if (typeof document === 'undefined') return;
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `bigasan-audit-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ConsoleAudit() {
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<EventFilter>('all');
  const [who, setWho] = useState<string>('everyone');
  const [range, setRange] = useState<Range>('today');

  // Reload every time the tab is opened, so new events show up
  useFocusEffect(
    useCallback(() => {
      auth
        .listAudit()
        .then(setEvents)
        .catch((e) => setError(e instanceof Error ? e.message : 'Could not load the audit trail.'));
    }, []),
  );

  const actors = useMemo(() => Array.from(new Set(events.map((e) => e.actor))).sort(), [events]);

  const since = useMemo(() => {
    if (range === 'all') return 0;
    const d = startOfDay(new Date());
    if (range !== 'today') d.setDate(d.getDate() - Number(range) + 1);
    return d.getTime();
  }, [range]);

  const shown = useMemo(() => {
    const kinds = FILTERS.find((f) => f.value === filter)?.kinds;
    const s = q.trim().toLowerCase();
    return events.filter(
      (e) =>
        new Date(e.at).getTime() >= since &&
        (!kinds || kinds.includes(e.kind)) &&
        (who === 'everyone' || e.actor === who) &&
        (!s || e.actor.includes(s) || e.detail.toLowerCase().includes(s)),
    );
  }, [events, filter, who, q, since]);

  const inRange = events.filter((e) => new Date(e.at).getTime() >= since);
  const count = (kinds: AuditKind[]) => inRange.filter((e) => kinds.includes(e.kind)).length;
  const rangeLabel = range === 'today' ? 'today' : range === 'all' ? 'all time' : `last ${range} days`;

  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: 12 }}>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 300, minWidth: 0, gap: 4 }}>
          <Text accessibilityRole="header" style={c.h1}>Audit trail</Text>
          <Text style={c.sub}>Every sign-in and account change, newest first. Entries can't be edited or deleted.</Text>
        </View>
        <WebButton title="Export CSV" onPress={() => downloadCSV(shown)} disabled={shown.length === 0} style={{ height: 40 }} />
      </View>

      {error ? <Notice tone="bad">{error}</Notice> : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        <TextInput value={q} onChangeText={setQ} placeholder="Search user or detail" placeholderTextColor="#8A928E" accessibilityLabel="Search audit trail" style={[c.input, { width: 240, maxWidth: '100%' }]} />
        <Segment options={[{ value: 'today', label: 'Today' }, { value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: 'all', label: 'All' }]} value={range} onChange={setRange} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {FILTERS.map((f) => (
          <Chip key={f.value} label={f.label} on={filter === f.value} onPress={() => setFilter(f.value)} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        <Text style={c.label}>User:</Text>
        <Chip label="Everyone" on={who === 'everyone'} onPress={() => setWho('everyone')} />
        {actors.map((a) => (
          <Chip key={a} label={`@${a}`} on={who === a} onPress={() => setWho(a)} />
        ))}
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        <Stat label={`Sign-ins ${rangeLabel}`} value={count(['signin'])} />
        <Stat label={`Failed sign-ins ${rangeLabel}`} value={count(['signin_failed'])} bad />
        <Stat label={`Account changes ${rangeLabel}`} value={count(['user_created', 'password_changed', 'password_reset', 'user_disabled', 'user_enabled'])} />
      </View>

      <Panel style={{ overflow: 'hidden' }}>
        <ScrollView horizontal contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ flexGrow: 1, minWidth: 860 }}>
        <View style={{ flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line, gap: 12 }}>
          <Text style={[c.th, { flex: 1.4 }]}>Time</Text>
          <Text style={[c.th, { flex: 1.2 }]}>Done by</Text>
          <Text style={[c.th, { flex: 1.5 }]}>Event</Text>
          <Text style={[c.th, { flex: 3 }]}>Details</Text>
          <Text style={[c.th, { flex: 1.6 }]}>Device</Text>
        </View>
        {shown.length === 0 ? (
          <Text style={{ padding: 20, color: colors.muted }}>No events for these filters.</Text>
        ) : (
          shown.map((e) => (
            <View key={e.id} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.lineSoft, gap: 12 }}>
              <Text style={{ flex: 1.4, color: colors.subtle }}>{relativeDate(e.at)}</Text>
              <Text style={{ flex: 1.2, fontWeight: '600', color: colors.ink }}>@{e.actor}</Text>
              <View style={{ flex: 1.5 }}>
                <Pill label={LABEL[e.kind]} tone={TONE[e.kind]} />
              </View>
              <Text style={{ flex: 3, color: colors.ink }}>{e.detail}</Text>
              <Text style={{ flex: 1.6, color: colors.muted }}>{e.device}</Text>
            </View>
          ))
        )}
        </View>
        </ScrollView>
      </Panel>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <Text style={{ color: colors.muted }}>
          Showing {shown.length} of {inRange.length} events ({rangeLabel})
        </Text>
        <Text style={{ color: colors.muted }}>The newest 2,000 entries are kept.</Text>
      </View>
    </View>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={{ height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: on ? 2 : 1, borderColor: on ? colors.green : '#D5D9D2', backgroundColor: on ? colors.greenSoft : '#FFFFFF', justifyContent: 'center' }}
    >
      <Text style={{ fontSize: 13, fontWeight: on ? '700' : '500', color: on ? colors.greenDark : colors.ink }}>{label}</Text>
    </Pressable>
  );
}

function Stat({ label, value, bad }: { label: string; value: number; bad?: boolean }) {
  return (
    <Panel style={{ flexGrow: 1, flexBasis: 200, paddingHorizontal: 16, paddingVertical: 14, gap: 2, borderColor: bad && value > 0 ? '#F3C9C3' : colors.line }}>
      <Text style={{ fontSize: 13, color: bad && value > 0 ? colors.red : colors.muted }}>{label}</Text>
      <Text style={{ fontSize: 24, fontWeight: '800', color: bad && value > 0 ? colors.red : colors.ink }}>{value}</Text>
    </Panel>
  );
}
