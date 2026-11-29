import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';
import { defaultRices, emptyTables, tablesFromLegacy, type Tables } from '../model';
import type { AuditEvent, AuditKind, AuthBackend, Role, SignInResult, StoreBackend, User } from './types';

/**
 * Local backend: everything is saved on this device (phone storage, or the
 * browser's storage for the web console). Accounts on the phone and in the
 * web console are NOT shared until the Supabase backend replaces this file.
 */

const USERS_KEY = 'bigasan:users:v1';
const SESSION_KEY = 'bigasan:session:v1';
const AUDIT_KEY = 'bigasan:audit:v1';
/** Old one-document format (before live sync) */
export const LEGACY_STORE_KEY = 'bigasan:data:v1';
/** Row tables, kept on this device */
export const TABLES_KEY = 'bigasan:tables:v2';
const MAX_AUDIT = 2000;

type StoredUser = User & { salt: string; passwordHash: string };

function newId(): string {
  return Crypto.randomUUID();
}

async function hashPassword(password: string, salt: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${password}`);
}

export function deviceLabel(): string {
  if (Platform.OS === 'ios') return 'iPhone';
  if (Platform.OS === 'android') return 'Android phone';
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Linux/.test(ua) ? 'Linux' : '';
  return os ? `${browser} · ${os}` : browser;
}

async function readJSON<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

async function writeJSON(key: string, value: unknown) {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

const loadUsers = () => readJSON<StoredUser[]>(USERS_KEY, []);
const saveUsers = (u: StoredUser[]) => writeJSON(USERS_KEY, u);

function publicUser(u: StoredUser): User {
  const { salt: _s, passwordHash: _p, ...rest } = u;
  return rest;
}

async function audit(actor: string, kind: AuditKind, detail: string) {
  const list = await readJSON<AuditEvent[]>(AUDIT_KEY, []);
  const ev: AuditEvent = { id: newId(), at: new Date().toISOString(), actor, kind, detail, device: deviceLabel() };
  // Append-only: entries are never edited or removed (except the oldest when over the limit)
  await writeJSON(AUDIT_KEY, [ev, ...list].slice(0, MAX_AUDIT));
}

async function sessionUser(): Promise<StoredUser | null> {
  const id = await AsyncStorage.getItem(SESSION_KEY);
  if (!id) return null;
  const users = await loadUsers();
  const u = users.find((x) => x.id === id);
  return u && u.active ? u : null;
}

async function requireDeveloper(): Promise<StoredUser> {
  const me = await sessionUser();
  if (!me || me.role !== 'developer') throw new Error('Only developer accounts can manage users.');
  return me;
}

function cleanUsername(username: string): string {
  return username.trim().toLowerCase().replace(/^@/, '');
}

function validateUsername(username: string) {
  if (!/^[a-z0-9._-]{3,20}$/.test(username)) {
    throw new Error('Username must be 3–20 characters: letters, numbers, dot, dash or underscore.');
  }
}

export function validatePassword(password: string): string | null {
  if (password.length < 8) return 'Password must be at least 8 characters.';
  return null;
}

export const localAuth: AuthBackend = {
  async hasUserWithRole(role: Role) {
    const users = await loadUsers();
    return users.some((u) => u.role === role);
  },

  async signIn(rawUsername, password): Promise<SignInResult> {
    const username = cleanUsername(rawUsername);
    const users = await loadUsers();
    const u = users.find((x) => x.username === username);
    if (!u) {
      await audit(username || '(blank)', 'signin_failed', 'Unknown username');
      return { ok: false, reason: 'Wrong username or password.' };
    }
    if (!u.active) {
      await audit(username, 'signin_failed', 'Account is disabled');
      return { ok: false, reason: 'This account is disabled. Ask your developer.' };
    }
    const hash = await hashPassword(password, u.salt);
    if (hash !== u.passwordHash) {
      await audit(username, 'signin_failed', 'Wrong password');
      return { ok: false, reason: 'Wrong username or password.' };
    }
    u.lastSignInAt = new Date().toISOString();
    await saveUsers(users);
    await AsyncStorage.setItem(SESSION_KEY, u.id);
    await audit(username, 'signin', Platform.OS === 'web' ? 'Web' : 'Bigasan app');
    return { ok: true, user: publicUser(u) };
  },

  async signOut() {
    const me = await sessionUser();
    if (me) await audit(me.username, 'signout', 'Signed out');
    await AsyncStorage.removeItem(SESSION_KEY);
  },

  async currentUser() {
    const u = await sessionUser();
    return u ? publicUser(u) : null;
  },

  async createFirstUser({ name, username: raw, role, password }) {
    const users = await loadUsers();
    if (users.some((u) => u.role === role)) throw new Error('Setup was already done on this device.');
    const username = cleanUsername(raw);
    validateUsername(username);
    const pwErr = validatePassword(password);
    if (pwErr) throw new Error(pwErr);
    if (users.some((u) => u.username === username)) throw new Error('That username is taken.');
    const salt = newId();
    const u: StoredUser = {
      id: newId(),
      username,
      name: name.trim(),
      role,
      active: true,
      mustChangePassword: false,
      createdAt: new Date().toISOString(),
      lastSignInAt: new Date().toISOString(),
      salt,
      passwordHash: await hashPassword(password, salt),
    };
    await saveUsers([...users, u]);
    await AsyncStorage.setItem(SESSION_KEY, u.id);
    await audit(username, 'user_created', `First-time setup: created @${username} as ${role === 'owner' ? 'Owner' : 'Developer'}`);
    return publicUser(u);
  },

  async changeOwnPassword(current, next) {
    const users = await loadUsers();
    const id = await AsyncStorage.getItem(SESSION_KEY);
    const u = users.find((x) => x.id === id);
    if (!u) return { ok: false, reason: 'Please sign in again.' };
    if ((await hashPassword(current, u.salt)) !== u.passwordHash) return { ok: false, reason: 'Your current password is wrong.' };
    const pwErr = validatePassword(next);
    if (pwErr) return { ok: false, reason: pwErr };
    if (next === current) return { ok: false, reason: 'Choose a password different from the current one.' };
    u.salt = newId();
    u.passwordHash = await hashPassword(next, u.salt);
    u.mustChangePassword = false;
    await saveUsers(users);
    await audit(u.username, 'password_changed', 'Changed own password');
    return { ok: true };
  },

  async listUsers() {
    await requireDeveloper();
    return (await loadUsers()).map(publicUser);
  },

  async createUser({ name, username: raw, role, tempPassword }) {
    const me = await requireDeveloper();
    const users = await loadUsers();
    const username = cleanUsername(raw);
    validateUsername(username);
    if (!name.trim()) throw new Error('Enter the full name.');
    const pwErr = validatePassword(tempPassword);
    if (pwErr) throw new Error(pwErr);
    if (users.some((u) => u.username === username)) throw new Error('That username is taken.');
    const salt = newId();
    const u: StoredUser = {
      id: newId(),
      username,
      name: name.trim(),
      role,
      active: true,
      mustChangePassword: true,
      createdAt: new Date().toISOString(),
      salt,
      passwordHash: await hashPassword(tempPassword, salt),
    };
    await saveUsers([...users, u]);
    await audit(me.username, 'user_created', `Created @${username} as ${role === 'owner' ? 'Owner' : 'Developer'}`);
    return publicUser(u);
  },

  async resetPassword(userId, tempPassword) {
    const me = await requireDeveloper();
    const pwErr = validatePassword(tempPassword);
    if (pwErr) throw new Error(pwErr);
    const users = await loadUsers();
    const u = users.find((x) => x.id === userId);
    if (!u) throw new Error('User not found.');
    u.salt = newId();
    u.passwordHash = await hashPassword(tempPassword, u.salt);
    u.mustChangePassword = true;
    await saveUsers(users);
    await audit(me.username, 'password_reset', `Reset the password for @${u.username}`);
  },

  async setActive(userId, active) {
    const me = await requireDeveloper();
    if (me.id === userId && !active) throw new Error("You can't disable your own account.");
    const users = await loadUsers();
    const u = users.find((x) => x.id === userId);
    if (!u) throw new Error('User not found.');
    u.active = active;
    await saveUsers(users);
    await audit(me.username, active ? 'user_enabled' : 'user_disabled', `${active ? 'Enabled' : 'Disabled'} @${u.username}`);
  },

  async listAudit() {
    await requireDeveloper();
    return readJSON<AuditEvent[]>(AUDIT_KEY, []);
  },
};

/** Read this device's tables; upgrade the old format the first time. */
export async function readLocalTables(): Promise<Tables | null> {
  const t = await readJSON<Tables | null>(TABLES_KEY, null);
  if (t) return { ...emptyTables(), ...t };
  const legacy = tablesFromLegacy(await readJSON(LEGACY_STORE_KEY, null));
  return legacy;
}

export const localStore: StoreBackend = {
  async load() {
    return (await readLocalTables()) ?? { ...emptyTables(), rices: defaultRices() };
  },
  async write() {
    // Saved together by cache() — there's no server in local mode
  },
  async cache(tables) {
    await writeJSON(TABLES_KEY, tables);
  },
  subscribe() {
    return () => {};
  },
  async pendingCount() {
    return 0;
  },
};
