import type { ActiveExperience } from '@/src/stores/app.store';
import type { UserRole } from '@/src/types/api';

export type HomeRoute = '/home' | '/provider';
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function postAuthRouteForRole(role: UserRole | undefined): HomeRoute {
  return role === 'PROVIDER' ? '/provider' : '/home';
}

export function postAuthMessageRoute(role: UserRole | undefined, providerId?: string) {
  if (role !== 'PROVIDER' && providerId && UUID_PATTERN.test(providerId)) {
    return {
      pathname: '/provider/[id]' as const,
      params: { id: providerId, startConversation: '1' as const },
    };
  }
  return postAuthRouteForRole(role);
}

export function homeForRole(role: UserRole | undefined, preferred?: ActiveExperience | null): HomeRoute {
  const experience = preferred ?? (role === 'PROVIDER' ? 'provider' : 'customer');
  if (experience === 'provider' && role === 'PROVIDER') return '/provider';
  return '/home';
}
