import { workspacesApi } from '@/lib/api';
import { homeForRole, type SessionUser } from '@/components/auth-provider';
import { plainPath } from '@/lib/page-language';

/** Pages anyone passes through. Nobody logs in to come back to one of these. */
const PASSING = ['/', '/login', '/register', '/join', '/become-a-provider', '/search', '/categories', '/ideas', '/account'];

/**
 * Where someone goes after logging in. People who work here land in their
 * workspace, unless they were in the middle of something, such as a chat.
 */
export async function pathAfterLogin(me: SessionUser, next: string | null): Promise<string> {
  const home = homeForRole(me.role);
  const passing = !next || PASSING.includes(plainPath(next.split(/[?#]/)[0]));
  if (!passing) return next;
  if (me.role !== 'CLIENT') return home;
  // An invited teammate can hold a client account and still have a workspace.
  const memberships = await workspacesApi.listMine().catch(() => []);
  return memberships.some(({ status }) => status === 'ACTIVE' || status === 'INVITED') ? '/dashboard' : (next ?? home);
}
