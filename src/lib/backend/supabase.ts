import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, FunctionsHttpError } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import { deviceLabel, STORE_KEY } from './local';
import type { AuditEvent, AuthBackend, Role, StoreDataBackend, User } from './types';

/**
 * Supabase backend: accounts, audit trail and shop records live in your Supabase project,
 * so the phone app and the web console share them.
 * Keys come from the .env file (see SUPABASE_SETUP.md).
 */

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
// Supabase's Connect page calls it EXPO_PUBLIC_SUPABASE_KEY; both names work
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '';
export const supabaseConfigured = !!url && !!key;

/** People type a username; Supabase needs an email, so we build one. No emails are ever sent. */
const EMAIL_DOMAIN = 'users.bigasan.app'; // must match supabase/functions/admin-users/index.ts
const emailFor = (username: string) => `${username.trim().toLowerCase().replace(/^@/, '')}@${EMAIL_DOMAIN}`;

export const supabase = supabaseConfigured
  ? createClient(url, key, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : (null as never);

type ProfileRow = {
  id: string;
  username: string;
  name: string;
  role: Role;
  active: boolean;
  must_change_password: boolean;
  created_at: string;
  last_sign_in_at: string | null;
};

const toUser = (p: ProfileRow): User => ({
  id: p.id,
  username: p.username,
  name: p.name,
  role: p.role,
  active: p.active,
  mustChangePassword: p.must_change_password,
  createdAt: p.created_at,
  lastSignInAt: p.last_sign_in_at ?? undefined,
});

async function myProfile(): Promise<User | null> {
  const { data: s } = await supabase.auth.getSession();
  if (!s.session) return null;
  const { data } = await supabase.from('profiles').select('*').eq('id', s.session.user.id).maybeSingle();
  return data ? toUser(data as ProfileRow) : null;
}

/** Call the admin-users Edge Function and turn its errors into readable messages. */
async function adminCall(body: Record<string, unknown>) {
  const { error } = await supabase.functions.invoke('admin-users', { body: { ...body, device: deviceLabel() } });
  if (error) {
    let msg = 'Could not reach the server. Check your internet connection.';
    if (error instanceof FunctionsHttpError) {
      try {
        const j = await error.context.json();
        if (j?.error) msg = j.error;
      } catch {
        // keep the general message
      }
    }
    throw new Error(msg);
  }
}

const place = () => (Platform.OS === 'web' ? 'Developer console' : 'Bigasan app');

export const supabaseAuth: AuthBackend = {
  async hasUserWithRole(role) {
    const { data, error } = await supabase.rpc('has_role', { p_role: role });
    if (error) throw new Error('Could not reach the server. Check your internet connection.');
    return !!data;
  },

  async signIn(username, password) {
    const clean = username.trim().toLowerCase().replace(/^@/, '');
    const { error } = await supabase.auth.signInWithPassword({ email: emailFor(clean), password });
    if (error) {
      const banned = /banned/i.test(error.message);
      const offline = /fetch|network/i.test(error.message);
      if (offline) return { ok: false, reason: 'Could not reach the server. Check your internet connection.' };
      await supabase.rpc('log_failed_signin', {
        p_username: clean,
        p_reason: banned ? 'Account is disabled' : 'Wrong username or password',
        p_device: deviceLabel(),
      });
      return { ok: false, reason: banned ? 'This account is disabled. Ask your developer.' : 'Wrong username or password.' };
    }
    const me = await myProfile();
    if (!me || !me.active) {
      await supabase.auth.signOut();
      return { ok: false, reason: 'This account is disabled. Ask your developer.' };
    }
    await supabase.rpc('log_my_event', { p_kind: 'signin', p_detail: place(), p_device: deviceLabel() });
    return { ok: true, user: (await myProfile()) ?? me };
  },

  async signOut() {
    await supabase.rpc('log_my_event', { p_kind: 'signout', p_detail: 'Signed out', p_device: deviceLabel() });
    await supabase.auth.signOut();
  },

  currentUser: myProfile,

  async createFirstUser({ name, username, role, password }) {
    await adminCall({ action: 'bootstrap', name, username, role, password });
    const res = await supabaseAuth.signIn(username, password);
    if (!res.ok) throw new Error(res.reason);
    return res.user;
  },

  async changeOwnPassword(current, next) {
    const me = await myProfile();
    if (!me) return { ok: false, reason: 'Please sign in again.' };
    if (next.length < 8) return { ok: false, reason: 'Password must be at least 8 characters.' };
    if (next === current) return { ok: false, reason: 'Choose a password different from the current one.' };
    // Re-check the current password before changing it
    const check = await supabase.auth.signInWithPassword({ email: emailFor(me.username), password: current });
    if (check.error) return { ok: false, reason: 'Your current password is wrong.' };
    const { error } = await supabase.auth.updateUser({ password: next });
    if (error) return { ok: false, reason: error.message };
    await supabase.rpc('log_my_event', { p_kind: 'password_changed', p_detail: 'Changed own password', p_device: deviceLabel() });
    return { ok: true };
  },

  async listUsers() {
    const { data, error } = await supabase.from('profiles').select('*').order('created_at');
    if (error) throw new Error(error.message);
    return (data as ProfileRow[]).map(toUser);
  },

  async createUser({ name, username, role, tempPassword }) {
    await adminCall({ action: 'create', name, username, role, tempPassword });
    const users = await supabaseAuth.listUsers();
    const u = users.find((x) => x.username === username.trim().toLowerCase());
    if (!u) throw new Error('User was created but could not be loaded.');
    return u;
  },

  async resetPassword(userId, tempPassword) {
    await adminCall({ action: 'reset', userId, tempPassword });
  },

  async setActive(userId, active) {
    await adminCall({ action: 'setActive', userId, active });
  },

  async listAudit() {
    const { data, error } = await supabase.from('audit_log').select('*').order('at', { ascending: false }).limit(2000);
    if (error) throw new Error(error.message);
    return (data as (Omit<AuditEvent, 'id'> & { id: number })[]).map((e) => ({ ...e, id: String(e.id) }));
  },
};

/**
 * Shop records. A copy is also kept on the phone so the store keeps working offline;
 * anything saved offline is sent to Supabase the next time there's internet.
 */
const DIRTY_KEY = 'bigasan:data:unsynced';

async function pushRemote(data: unknown): Promise<boolean> {
  const { data: s } = await supabase.auth.getSession();
  const { error } = await supabase
    .from('store_data')
    .upsert({ id: 1, data, updated_at: new Date().toISOString(), updated_by: s.session?.user.id ?? null });
  return !error;
}

export const supabaseStoreData: StoreDataBackend = {
  async load<T>() {
    const rawLocal = await AsyncStorage.getItem(STORE_KEY);
    const local = rawLocal ? (JSON.parse(rawLocal) as T) : null;
    const unsynced = (await AsyncStorage.getItem(DIRTY_KEY)) === '1';

    if (unsynced && local) {
      // Changes made while offline win; try to send them now
      if (await pushRemote(local)) await AsyncStorage.removeItem(DIRTY_KEY);
      return local;
    }

    const { data, error } = await supabase.from('store_data').select('data').eq('id', 1).maybeSingle();
    if (error) {
      if (local) return local; // offline: use the phone copy
      throw new Error('Could not load your records. Check your internet connection.');
    }
    if (data?.data && Object.keys(data.data).length > 0) {
      await AsyncStorage.setItem(STORE_KEY, JSON.stringify(data.data));
      return data.data as T;
    }
    // Nothing in Supabase yet: upload what's already on this phone (first switch to the database)
    if (local) await pushRemote(local);
    return local;
  },

  async save<T>(data: T) {
    await AsyncStorage.setItem(STORE_KEY, JSON.stringify(data));
    await AsyncStorage.setItem(DIRTY_KEY, '1');
    if (await pushRemote(data)) await AsyncStorage.removeItem(DIRTY_KEY);
  },
};
