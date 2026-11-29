/**
 * The one place the app chooses where data lives.
 *
 * - With EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in your .env file,
 *   everything is saved in Supabase (shared by the phone app and the web console).
 * - Without them, everything is saved on this device only (the old behaviour).
 */
import { localAuth, localStore } from './local';
import { supabaseAuth, supabaseConfigured, supabaseStore } from './supabase';

export const usingSupabase = supabaseConfigured;
export const auth = supabaseConfigured ? supabaseAuth : localAuth;
export const store = supabaseConfigured ? supabaseStore : localStore;
export { validatePassword } from './local';
export type * from './types';
