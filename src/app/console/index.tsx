import * as Crypto from 'expo-crypto';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Notice, Panel, Pill, WebButton, WebField, c } from '@/components/console-ui';
import { Avatar } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { auth, type Role, type User } from '@/lib/backend';
import { relativeDate } from '@/lib/format';
import { colors } from '@/lib/theme';

const WORDS = ['palay', 'bigas', 'sako', 'tindahan', 'kanin', 'ani', 'bukid', 'tahong', 'mais', 'gabi'];

/** Easy-to-read temporary password, e.g. "palay-47-sako" */
function makeTempPassword(): string {
  const b = Crypto.getRandomBytes(3);
  return `${WORDS[b[0] % WORDS.length]}-${10 + (b[1] % 90)}-${WORDS[b[2] % WORDS.length]}`;
}

function confirmWeb(message: string): boolean {
  return typeof window !== 'undefined' && typeof window.confirm === 'function' ? window.confirm(message) : true;
}

export default function ConsoleUsers() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [q, setQ] = useState('');
  const [notice, setNotice] = useState<{ tone: 'good' | 'bad'; text: string } | null>(null);

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<Role>('owner');
  const [temp, setTemp] = useState(makeTempPassword());
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setUsers(await auth.listUsers());
    } catch (e) {
      setNotice({ tone: 'bad', text: e instanceof Error ? e.message : 'Could not load users.' });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return users
      .filter((u) => !s || u.name.toLowerCase().includes(s) || u.username.includes(s))
      .sort((a, b) => a.role.localeCompare(b.role) || a.name.localeCompare(b.name));
  }, [users, q]);

  const run = async (fn: () => Promise<void>, ok: string) => {
    try {
      await fn();
      setNotice({ tone: 'good', text: ok });
      await load();
    } catch (e) {
      setNotice({ tone: 'bad', text: e instanceof Error ? e.message : 'Something went wrong.' });
    }
  };

  const create = async () => {
    setBusy(true);
    await run(async () => {
      await auth.createUser({ name, username, role, tempPassword: temp });
    }, `Created @${username.trim().toLowerCase()}. Give them the temporary password “${temp}” — they’ll set their own when they first sign in.`);
    setBusy(false);
    setName('');
    setUsername('');
    setTemp(makeTempPassword());
  };

  const reset = (u: User) => {
    if (!confirmWeb(`Reset the password for @${u.username}?`)) return;
    const pw = makeTempPassword();
    run(() => auth.resetPassword(u.id, pw), `New temporary password for @${u.username}: “${pw}”. They’ll be asked to change it when they sign in.`);
  };

  const toggle = (u: User) => {
    if (u.active && !confirmWeb(`Disable @${u.username}? They won't be able to sign in.`)) return;
    run(() => auth.setActive(u.id, !u.active), `${u.active ? 'Disabled' : 'Enabled'} @${u.username}.`);
  };

  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: 12 }}>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 300, minWidth: 0, gap: 4 }}>
          <Text accessibilityRole="header" style={c.h1}>Users</Text>
          <Text style={c.sub}>Accounts that can sign in to the Bigasan app and this console.</Text>
        </View>
        <TextInput value={q} onChangeText={setQ} placeholder="Search users" placeholderTextColor="#8A928E" accessibilityLabel="Search users" style={[c.input, { width: 260, maxWidth: '100%' }]} />
      </View>

      <Notice tone="info">Developer accounts manage users only. Sales, utang and stock are visible to the Owner only.</Notice>
      {notice ? (
        <Notice tone={notice.tone} onClose={() => setNotice(null)}>
          {notice.text}
        </Notice>
      ) : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
        {/* Users table */}
        <Panel style={{ flexGrow: 999, flexShrink: 1, flexBasis: 640, minWidth: 0, overflow: 'hidden' }}>
          <ScrollView horizontal contentContainerStyle={{ flexGrow: 1 }}>
          <View style={{ flexGrow: 1, minWidth: 760 }}>
          <View style={{ flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line }}>
            <Text style={[c.th, { flex: 3 }]}>Name</Text>
            <Text style={[c.th, { flex: 1.3 }]}>Role</Text>
            <Text style={[c.th, { flex: 1.3 }]}>Status</Text>
            <Text style={[c.th, { flex: 1.6 }]}>Last sign-in</Text>
            <Text style={[c.th, { flex: 2.6, textAlign: 'right' }]}>Actions</Text>
          </View>
          {shown.length === 0 ? (
            <Text style={{ padding: 20, color: colors.muted }}>No users match.</Text>
          ) : (
            shown.map((u) => (
              <View key={u.id} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.lineSoft }}>
                <View style={{ flex: 3, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Avatar name={u.name} size={36} />
                  <View>
                    <Text style={{ fontWeight: '600', color: colors.ink }}>
                      {u.name}
                      {u.id === me?.id ? <Text style={{ color: colors.muted, fontWeight: '400' }}> (you)</Text> : null}
                    </Text>
                    <Text style={{ fontSize: 13, color: colors.muted }}>@{u.username}</Text>
                  </View>
                </View>
                <View style={{ flex: 1.3 }}>
                  <Pill label={u.role === 'owner' ? 'Owner' : 'Developer'} tone={u.role === 'owner' ? 'green' : 'blue'} />
                </View>
                <View style={{ flex: 1.3, gap: 2 }}>
                  <Text style={{ fontWeight: '600', color: u.active ? colors.paid : colors.muted }}>● {u.active ? 'Active' : 'Disabled'}</Text>
                  {u.mustChangePassword ? <Text style={{ fontSize: 12, color: colors.orange }}>Temp password</Text> : null}
                </View>
                <Text style={{ flex: 1.6, color: colors.subtle }}>{u.lastSignInAt ? relativeDate(u.lastSignInAt) : 'Never'}</Text>
                <View style={{ flex: 2.6, flexDirection: 'row', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
                  <WebButton title="Reset password" onPress={() => reset(u)} />
                  {u.id !== me?.id ? (
                    <WebButton title={u.active ? 'Disable' : 'Enable'} tone={u.active ? 'danger' : 'good'} onPress={() => toggle(u)} />
                  ) : null}
                </View>
              </View>
            ))
          )}
          </View>
          </ScrollView>
        </Panel>

        {/* Add user */}
        <Panel style={{ flexGrow: 1, flexShrink: 1, flexBasis: 320, padding: 20, gap: 14 }}>
          <Text accessibilityRole="header" style={{ fontSize: 18, fontWeight: '700', color: colors.ink }}>Add user</Text>
          <WebField label="Full name" value={name} onChangeText={setName} autoCapitalize="words" placeholder="e.g. Mark Santos" />
          <WebField label="Username" value={username} onChangeText={setUsername} placeholder="e.g. mark" />
          <View style={{ gap: 6 }}>
            <Text style={c.label}>Role</Text>
            <View style={{ flexDirection: 'row', gap: 8 }} accessibilityRole="radiogroup">
              {(
                [
                  { value: 'owner', title: 'Owner', sub: 'Phone app, everything' },
                  { value: 'developer', title: 'Developer', sub: 'This console, users only' },
                ] as const
              ).map((o) => {
                const on = role === o.value;
                return (
                  <Pressable
                    key={o.value}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    onPress={() => setRole(o.value)}
                    style={{ flex: 1, borderWidth: on ? 2 : 1, borderColor: on ? colors.green : '#D5D9D2', backgroundColor: on ? colors.greenSoft : '#FFFFFF', borderRadius: 10, padding: on ? 10 : 11, gap: 2 }}
                  >
                    <Text style={{ fontSize: 14, fontWeight: '700', color: on ? colors.greenDark : colors.ink }}>{o.title}</Text>
                    <Text style={{ fontSize: 12, color: colors.muted }}>{o.sub}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <View style={{ gap: 6 }}>
            <Text style={c.label}>Temporary password</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput value={temp} onChangeText={setTemp} autoCapitalize="none" accessibilityLabel="Temporary password" style={[c.input, { flex: 1, minWidth: 0 }]} />
              <WebButton title="Generate" onPress={() => setTemp(makeTempPassword())} style={{ height: 40 }} />
            </View>
            <Text style={{ fontSize: 12, color: colors.muted }}>They’ll be asked to change it the first time they sign in.</Text>
          </View>
          <WebButton title={busy ? 'Creating…' : 'Create user'} tone="primary" onPress={create} disabled={busy} style={{ height: 44 }} />
        </Panel>
      </View>
    </View>
  );
}
