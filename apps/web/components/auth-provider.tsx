'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  authApi,
  clearTokens,
  isLoggedIn,
  sessionEnded,
  setSession,
  usersApi,
  type AuthTokens,
} from '@/lib/api';
import { disconnectSocket } from '@/lib/socket';
import { clearOutboxes } from '@/lib/chat';
import { sendFriendCode } from '@/lib/friend-code';
import { forgetAlerts } from '@/lib/push';
import { track } from '@/lib/visit';

export interface SessionUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  role: 'CLIENT' | 'PROVIDER' | 'ADMIN';
  status: string;
  emailVerified: boolean;
  // BCP-47 tag from the account's `locale` column; see lib/locales.ts. Absent
  // from older API responses, which is why LocaleProvider re-resolves it.
  locale?: string;
  countryCode?: string | null;
  displayCurrency?: string | null;
  // Sign-in method summary from /users/me. Optional so an older API (or a
  // cached response from before this field existed) does not break the UI.
  googleLinked?: boolean;
  googleEmail?: string | null;
  hasPassword?: boolean;
}

interface AuthContextValue {
  user: SessionUser | null;
  // True until the initial /users/me probe settles. Guards must wait for this
  // before redirecting, or a signed-in PROVIDER gets bounced to /login on a
  // hard refresh simply because the role hadn't loaded yet.
  loading: boolean;
  /** Signed in before, but the server cannot be reached now to check it. */
  unreachable: boolean;
  login: (tokens: AuthTokens) => Promise<SessionUser>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [unreachable, setUnreachable] = useState(false);

  const refresh = useCallback(async () => {
    if (!isLoggedIn()) {
      setUser(null);
      setUnreachable(false);
      setLoading(false);
      return;
    }
    try {
      setUser(await usersApi.me());
      setUnreachable(false);
    } catch (err) {
      // Without internet we cannot know, so the person stays signed in and we
      // ask again later. Whoever was shown stays shown.
      if (!sessionEnded(err)) {
        setUnreachable(true);
        return;
      }
      // A 401 here means the session cookie is dead. request() already tried
      // to refresh it once; if that also failed it cleared the local hint, so
      // drop the user rather than leaving a phantom session behind.
      clearTokens();
      setUnreachable(false);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!unreachable) return;
    const again = () => void refresh();
    window.addEventListener('online', again);
    // The browser can say "online" while the server is still out of reach.
    const timer = window.setInterval(again, 20_000);
    return () => {
      window.removeEventListener('online', again);
      window.clearInterval(timer);
    };
  }, [unreachable, refresh]);

  const login = useCallback(
    async (tokens: AuthTokens) => {
      setSession(tokens);
      setLoading(true);
      // Do the /users/me probe here rather than delegating to refresh(): the
      // login form must know whether the session actually works. Swallowing
      // the failure (as refresh() does for background probes) left the user on
      // /login with no message — the "nothing happens" sign-in bug.
      try {
        const me = await usersApi.me();
        setUser(me);
        setUnreachable(false);
        sendFriendCode();
        track('signed_in');
        return me;
      } catch (err) {
        clearTokens();
        setUser(null);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const logout = useCallback(async () => {
    // Revoke server-side first, but never let a failure here trap the user in
    // a signed-in state they can't leave — the local clear is unconditional.
    // The next person on this device must not get this person's messages.
    await forgetAlerts();
    await authApi.logout().catch(() => undefined);
    clearTokens();
    disconnectSocket();
    clearOutboxes();
    setUnreachable(false);
    setUser(null);
    router.replace('/');
    router.refresh();
  }, [router]);

  const value = useMemo(
    () => ({ user, loading, unreachable, login, logout, refresh }),
    [user, loading, unreachable, login, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

/**
 * Where a freshly authenticated user of each role should land.
 *
 * This used to be decided ad hoc at each call site, and the copies disagreed:
 * login sent everyone to '/', registration sent ADMIN to '/dashboard', and
 * RequireAdmin sent non-admins to '/dashboard' or '/'. An ADMIN following
 * that trail reached /dashboard, which found no workspace for them and
 * bounced them to /provider/onboarding — a wizard a moderator can never
 * complete, because an admin holds no workspace and is not building a
 * provider profile. Moderators belong in /admin; that is the only surface
 * they actually have.
 */
export function homeForRole(role: SessionUser['role'] | null | undefined): string {
  switch (role) {
    case 'ADMIN':
      return '/admin';
    case 'PROVIDER':
      // The workspace frame around this page also handles a provider who has
      // not finished setup yet.
      return '/provider/dashboard';
    case 'CLIENT':
    default:
      return '/';
  }
}

/** The role-aware helpers the UI actually needs, in one place. */
export function useSession() {
  const { user, loading, unreachable, refresh } = useAuth();
  return {
    user,
    loading,
    unreachable,
    refresh,
    // True only for a real PROVIDER. An ADMIN can reach provider surfaces
    // when they also own a provider profile, but that is a workspace
    // membership, not a property of the role — folding ADMIN in here is what
    // sent moderators into provider onboarding. Use `isAdmin` (below) or
    // `homeForRole` when the distinction matters.
    isProvider: user?.role === 'PROVIDER',
    isAdmin: user?.role === 'ADMIN',
    isClient: user?.role === 'CLIENT',
    home: homeForRole(user?.role),
  };
}
