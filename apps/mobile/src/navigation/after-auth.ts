import type { useRouter } from 'expo-router';
import { postAuthMessageRoute } from '@/src/navigation/role-routes';
import type { UserRole } from '@/src/types/api';

type Router = Pick<ReturnType<typeof useRouter>, 'replace' | 'dismissTo'>;

/** A page of this app that a link asked for, or nothing: links can carry anything. */
export function safePath(path?: string): string | undefined {
  return path?.startsWith('/') && !path.startsWith('//') ? path : undefined;
}

/**
 * After signing in, people go on with what they were doing. The page they came
 * from is still open underneath, so this goes back to it instead of opening a
 * second copy.
 */
export function goOnAfterAuth(router: Router, role: UserRole | undefined, came: { redirect?: string; messageProviderId?: string }) {
  const path = safePath(came.redirect);
  if (path) router.dismissTo(path as never);
  else router.replace(postAuthMessageRoute(role, came.messageProviderId) as never);
}
