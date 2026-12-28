import { useCallback, useEffect, useRef } from 'react';
import { useFocusEffect, useNavigation, usePathname, useRouter } from 'expo-router';
import { useAuthStore } from '@/src/stores/auth.store';
import { useAppStore } from '@/src/stores/app.store';
import { homeForRole } from '@/src/navigation/role-routes';
import type { UserRole } from '@/src/types/api';

/**
 * Screens stay mounted under the one on top, and `usePathname` is the path of
 * the whole app. So a guard may send people away only while its own screen is
 * on top; otherwise a forgotten Welcome screen sends every tap back to Home.
 */
export function useGuardRedirect(target: string | null) {
  const router = useRouter();
  const path = useRef('');
  path.current = usePathname();
  useFocusEffect(
    useCallback(() => {
      if (target && path.current !== target) router.replace(target as never);
    }, [router, target]),
  );
}

/** With `guests`, people without an account may look too, as on the website. */
export function useRoleGuard(allowed: UserRole[], { guests = false }: { guests?: boolean } = {}) {
  const router = useRouter();
  const navigation = useNavigation();
  const status = useAuthStore((state) => state.status);
  const user = useAuthStore((state) => state.user);
  const activeExperience = useAppStore((state) => state.activeExperience);
  const onboardingComplete = useAppStore((state) => state.onboardingComplete);
  const authorized = status === 'authenticated' && Boolean(user) && allowed.includes(user!.role);

  const entry = onboardingComplete ? '/login' : '/welcome';
  const wrongRole = status === 'authenticated' && user && !authorized;
  useGuardRedirect(status === 'anonymous' ? (guests ? null : entry) : wrongRole ? homeForRole(user.role, activeExperience) : null);

  // The session can end while a screen without a guard is on top. Leave it
  // once; after that the person is free to move around the sign-in screens.
  const wasSignedIn = useRef(false);
  useEffect(() => {
    if (status === 'authenticated') wasSignedIn.current = true;
    if (status !== 'anonymous' || !wasSignedIn.current) return;
    wasSignedIn.current = false;
    if (!navigation.isFocused()) router.replace(entry);
  }, [status, navigation, router, entry]);

  return { ready: authorized || (guests && status === 'anonymous'), user: authorized ? user : null };
}

export function useGuestGuard() {
  const status = useAuthStore((state) => state.status);
  const user = useAuthStore((state) => state.user);
  const activeExperience = useAppStore((state) => state.activeExperience);
  const signedIn = status === 'authenticated' && user?.emailVerified !== false;

  useGuardRedirect(signedIn ? homeForRole(user?.role, activeExperience) : null);

  return { ready: status === 'anonymous' };
}
