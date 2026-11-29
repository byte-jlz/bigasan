import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { auth, type Role, type User } from './backend';

/** Which account the first-time setup creates here: phone → Owner, website → Developer. */
export const PLACE_ROLE: Role = Platform.OS === 'web' ? 'developer' : 'owner';

type AuthState = {
  ready: boolean;
  user: User | null;
  /** No account of this place's role exists yet → show first-time setup */
  needsSetup: boolean;
  signIn: (username: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  setup: (input: { name: string; username: string; password: string }) => Promise<string | null>;
  changePassword: (current: string, next: string) => Promise<string | null>;
};

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);

  const refresh = useCallback(async () => {
    const [me, hasRole] = await Promise.all([auth.currentUser(), auth.hasUserWithRole(PLACE_ROLE)]);
    setUser(me);
    setNeedsSetup(!hasRole && !me);
  }, []);

  useEffect(() => {
    refresh()
      .catch(() => {})
      .finally(() => setReady(true));
  }, [refresh]);

  const signIn = useCallback(async (username: string, password: string) => {
    const res = await auth.signIn(username, password);
    if (!res.ok) return res.reason;
    setUser(res.user);
    return null;
  }, []);

  const signOut = useCallback(async () => {
    await auth.signOut();
    setUser(null);
  }, []);

  const setup = useCallback(async (input: { name: string; username: string; password: string }) => {
    try {
      const u = await auth.createFirstUser({ ...input, role: PLACE_ROLE });
      setUser(u);
      setNeedsSetup(false);
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : 'Something went wrong.';
    }
  }, []);

  const changePassword = useCallback(
    async (current: string, next: string) => {
      const res = await auth.changeOwnPassword(current, next);
      if (!res.ok) return res.reason ?? 'Could not change password.';
      await refresh();
      return null;
    },
    [refresh],
  );

  return (
    <Ctx.Provider value={{ ready, user, needsSetup, signIn, signOut, setup, changePassword }}>{children}</Ctx.Provider>
  );
}

export function useAuth(): AuthState {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth must be used inside AuthProvider');
  return c;
}
