import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, FunctionsHttpError } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import { defaultRices, emptyTables, tablesFromLegacy, upsertRow, type RowOf, type TableName, type Tables } from '../model';
import { deviceLabel, LEGACY_STORE_KEY, readLocalTables, TABLES_KEY } from './local';
import type { AuditEvent, AuthBackend, RefusedWrite, Role, StoreBackend, User } from './types';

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

const place = () => (Platform.OS === 'web' ? 'Web' : 'Bigasan app');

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

/* ------------------------------------------------------------------ */
/* Shop records: one row per item, live updates, offline queue         */
/* ------------------------------------------------------------------ */

const DB_TABLE: Record<TableName, string> = { rices: 'rices', customers: 'customers', txns: 'txns', moves: 'stock_moves' };
const QUEUE_KEY = 'bigasan:queue:v2';
type QueueItem = { table: TableName; row: RowOf<TableName> };

const num = (v: unknown) => (v === null || v === undefined ? undefined : Number(v));
const opt = <T,>(v: T | null | undefined) => (v === null ? undefined : v);

// App row (camelCase) → database row (snake_case)
function toDb(table: TableName, r: any): Record<string, unknown> {
  switch (table) {
    case 'rices':
      return { id: r.id, name: r.name, cash_price: r.cashPrice, utang_price: r.utangPrice, sack_kg: r.sackKg, archived: !!r.archived, updated_at: r.updatedAt };
    case 'customers':
      return { id: r.id, name: r.name, phone: r.phone ?? null, address: r.address ?? null, reminder: r.reminder ?? null, archived: !!r.archived, created_at: r.createdAt, updated_at: r.updatedAt };
    case 'txns':
      return {
        id: r.id, kind: r.kind, date: r.date, amount: r.amount, paid_with: r.paidWith, customer_id: r.customerId ?? null,
        rice_id: r.riceId ?? null, rice_name: r.riceName ?? null, kg: r.kg ?? null, price_per_kg: r.pricePerKg ?? null,
        cash_received: r.cashReceived ?? null, note: r.note ?? null, deleted: !!r.deleted, updated_at: r.updatedAt,
      };
    case 'moves':
      return { id: r.id, rice_id: r.riceId, kg: r.kg, kind: r.kind, at: r.at };
  }
}

// Database row → app row
function fromDb(table: TableName, d: any): any {
  switch (table) {
    case 'rices':
      return { id: d.id, name: d.name, cashPrice: Number(d.cash_price), utangPrice: Number(d.utang_price), sackKg: Number(d.sack_kg), archived: d.archived, updatedAt: d.updated_at };
    case 'customers':
      return { id: d.id, name: d.name, phone: opt(d.phone), address: opt(d.address), reminder: opt(d.reminder), archived: d.archived, createdAt: d.created_at, updatedAt: d.updated_at };
    case 'txns':
      return {
        id: d.id, kind: d.kind, date: d.date, amount: Number(d.amount), paidWith: d.paid_with, customerId: opt(d.customer_id),
        riceId: opt(d.rice_id), riceName: opt(d.rice_name), kg: num(d.kg), pricePerKg: num(d.price_per_kg),
        cashReceived: num(d.cash_received), note: opt(d.note), deleted: d.deleted, updatedAt: d.updated_at,
      };
    case 'moves':
      return { id: d.id, riceId: d.rice_id, kg: Number(d.kg), kind: d.kind, at: d.at };
  }
}

async function readQueue(): Promise<QueueItem[]> {
  try {
    return JSON.parse((await AsyncStorage.getItem(QUEUE_KEY)) ?? '[]');
  } catch {
    return [];
  }
}

/**
 * Every read-change-write of the queue runs one at a time through this lock.
 * Without it, two saves in a row (e.g. a new rice plus its starting stock) both read the
 * same queue and the second one overwrote the first, so the new rice was never uploaded.
 */
let queueLock: Promise<unknown> = Promise.resolve();
function withQueueLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = queueLock.then(fn, fn);
  queueLock = run.catch(() => {});
  return run;
}

/** Told when the database refuses a change, so the app can say it wasn't saved. */
const refusedListeners = new Set<(r: RefusedWrite) => void>();

let flushing: Promise<void> | null = null;
let flushAgain = false;

/** Send waiting changes to Supabase, oldest first. Stops at the first failure (e.g. offline). */
async function sendQueued() {
  for (;;) {
    const item = (await withQueueLock(readQueue))[0];
    if (!item) return;
    const { error } = await supabase.from(DB_TABLE[item.table]).upsert(toDb(item.table, item.row));
    // No error code = couldn't reach the server → try again later.
    // An error code = the database refused this row (it will never succeed) → skip it so others still upload.
    if (error && !error.code) return;
    if (error) {
      console.warn('Bigasan: a change was refused by the database and skipped', item.table, error.message);
      refusedListeners.forEach((cb) => cb({ table: item.table, row: item.row, message: error.message }));
    }
    // Drop the one just sent (new changes are only ever added at the end)
    await withQueueLock(async () => {
      const queue = await readQueue();
      if (queue[0] && queue[0].table === item.table && queue[0].row.id === item.row.id) queue.shift();
      await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
    });
  }
}

function flushQueue(): Promise<void> {
  if (flushing) {
    // A flush is already running; make sure it looks again for anything added meanwhile
    flushAgain = true;
    return flushing;
  }
  flushing = (async () => {
    do {
      flushAgain = false;
      await sendQueued();
    } while (flushAgain);
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

/** Apply waiting (not yet uploaded) changes on top of what came from the server */
function withQueue(tables: Tables, queue: QueueItem[]): Tables {
  const t = { ...tables };
  for (const q of queue) (t as any)[q.table] = upsertRow((t as any)[q.table], q.row);
  return t;
}

async function fetchAll(): Promise<Tables | null> {
  const names = Object.keys(DB_TABLE) as TableName[];
  const results = await Promise.all(names.map((n) => supabase.from(DB_TABLE[n]).select('*').limit(100000)));
  if (results.some((r) => r.error)) return null;
  const t = emptyTables();
  names.forEach((n, i) => ((t as any)[n] = (results[i].data ?? []).map((d) => fromDb(n, d))));
  return t;
}

/** First time on live sync: move records from the old one-document format into rows. */
async function migrateLegacy(): Promise<Tables> {
  // Prefer the old Supabase document; fall back to what's on this phone
  let legacy: Tables | null = null;
  const { data } = await supabase.from('store_data').select('data').eq('id', 1).maybeSingle();
  if (data?.data) legacy = tablesFromLegacy(data.data);
  if (!legacy) {
    const raw = await AsyncStorage.getItem(LEGACY_STORE_KEY);
    legacy = raw ? tablesFromLegacy(JSON.parse(raw)) : null;
  }
  const tables = legacy ?? { ...emptyTables(), rices: defaultRices() };
  const items: QueueItem[] = (Object.keys(DB_TABLE) as TableName[]).flatMap((n) => (tables[n] as RowOf<TableName>[]).map((row) => ({ table: n, row })));
  await withQueueLock(async () => AsyncStorage.setItem(QUEUE_KEY, JSON.stringify([...(await readQueue()), ...items])));
  await flushQueue();
  return tables;
}

export const supabaseStore: StoreBackend = {
  async load() {
    await flushQueue();
    // Hold the queue while fetching, so a change can't be sent and dropped from the queue
    // in between (it would then be in neither the fetched rows nor the queue)
    const { remote, queue } = await withQueueLock(async () => {
      const r = await fetchAll();
      return { remote: r, queue: await readQueue() };
    });
    if (remote) {
      const isEmpty = !remote.rices.length && !remote.customers.length && !remote.txns.length && !remote.moves.length;
      if (isEmpty && !queue.length) return migrateLegacy();
      return withQueue(remote, queue);
    }
    // Offline: open with this phone's copy plus anything waiting to upload
    const cached = await readLocalTables();
    if (cached) return withQueue(cached, queue);
    throw new Error('Could not load your records. Check your internet connection.');
  },

  async write(table, row) {
    await withQueueLock(async () => {
      const queue = await readQueue();
      queue.push({ table, row });
      await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
    });
    flushQueue().catch(() => {});
  },

  onRefused(cb) {
    refusedListeners.add(cb);
    return () => {
      refusedListeners.delete(cb);
    };
  },

  async cache(tables) {
    await AsyncStorage.setItem(TABLES_KEY, JSON.stringify(tables));
  },

  subscribe(onRow, onReconnect) {
    let firstJoin = true;
    const channel = supabase.channel('bigasan-store');
    (Object.keys(DB_TABLE) as TableName[]).forEach((name) => {
      channel.on('postgres_changes' as any, { event: '*', schema: 'public', table: DB_TABLE[name] }, (payload: any) => {
        if (payload.new && payload.new.id) onRow(name, fromDb(name, payload.new));
      });
    });
    channel.subscribe((status: string) => {
      if (status === 'SUBSCRIBED') {
        // After a dropped connection, reload so nothing missed while offline is lost
        if (!firstJoin) onReconnect();
        firstJoin = false;
        flushQueue().catch(() => {});
      }
    });
    return () => {
      supabase.removeChannel(channel);
    };
  },

  async pendingCount() {
    return (await readQueue()).length;
  },
};
