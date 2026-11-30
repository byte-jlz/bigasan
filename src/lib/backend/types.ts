/**
 * The shapes every backend must provide.
 *
 * Today the app uses `local.ts` (saved on this device only).
 * Next step: add `supabase.ts` that implements the same functions,
 * then switch the export in `index.ts`. The screens won't need changes.
 */

import type { RowOf, TableName, Tables } from '../model';

export type Role = 'owner' | 'developer';

export type User = {
  id: string;
  username: string;
  name: string;
  role: Role;
  active: boolean;
  /** Set when a developer creates the account or resets the password */
  mustChangePassword: boolean;
  createdAt: string;
  lastSignInAt?: string;
};

export type AuditKind =
  | 'signin'
  | 'signin_failed'
  | 'signout'
  | 'user_created'
  | 'password_changed'
  | 'password_reset'
  | 'user_disabled'
  | 'user_enabled';

export type AuditEvent = {
  id: string;
  at: string; // ISO time
  actor: string; // username of who did it (or who tried to sign in)
  kind: AuditKind;
  detail: string;
  device: string;
};

export type SignInResult =
  | { ok: true; user: User }
  | { ok: false; reason: string };

export interface AuthBackend {
  /** True when at least one account with this role exists (used for first-time setup). */
  hasUserWithRole(role: Role): Promise<boolean>;
  signIn(username: string, password: string): Promise<SignInResult>;
  signOut(): Promise<void>;
  /** The account signed in on this device, if any. */
  currentUser(): Promise<User | null>;
  /** First-time setup: creates the first account and signs it in. */
  createFirstUser(input: { name: string; username: string; role: Role; password: string }): Promise<User>;
  changeOwnPassword(currentPassword: string, newPassword: string): Promise<{ ok: boolean; reason?: string }>;

  // Developer-only actions
  listUsers(): Promise<User[]>;
  createUser(input: { name: string; username: string; role: Role; tempPassword: string }): Promise<User>;
  resetPassword(userId: string, tempPassword: string): Promise<void>;
  setActive(userId: string, active: boolean): Promise<void>;
  listAudit(): Promise<AuditEvent[]>;
}

/**
 * Shop records (rice, customers, sales, stock). One row per item.
 * - load(): everything, plus any changes still waiting to upload (offline)
 * - write(): save one row (queued and retried if offline)
 * - cache(): keep a copy on this device so the app opens offline
 * - subscribe(): live changes from other phones/browsers (Supabase only)
 */
export interface StoreBackend {
  load(): Promise<Tables>;
  write<T extends TableName>(table: T, row: RowOf<T>): Promise<void>;
  cache(tables: Tables): Promise<void>;
  subscribe(onRow: <T extends TableName>(table: T, row: RowOf<T>) => void, onReconnect: () => void): () => void;
  /** Changes saved on this device that haven't reached the database yet */
  pendingCount(): Promise<number>;
  /** Called when the database refuses a saved change (Supabase only). Returns an unsubscribe. */
  onRefused?(cb: (r: RefusedWrite) => void): () => void;
}

/** A change the database would not accept (e.g. not allowed, or a missing table). */
export type RefusedWrite = { table: TableName; row: RowOf<TableName>; message: string };
