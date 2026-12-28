jest.mock('@/src/services/api/endpoints/users', () => ({ usersApi: { me: jest.fn() } }));
jest.mock('@/src/services/api/endpoints/workspaces', () => ({ workspacesApi: { list: jest.fn(async () => []) } }));

import { usersApi } from '@/src/services/api/endpoints/users';
import { useAppStore } from '@/src/stores/app.store';
import { useAuthStore } from '@/src/stores/auth.store';
import { homeForRole } from '@/src/navigation/role-routes';

const tokens = { accessToken: 'a', refreshToken: 'r' } as never;

/** The home the sign-in screen picks at the moment the person counts as signed in. */
async function homeAtSignIn(role: 'CLIENT' | 'PROVIDER') {
  (usersApi.me as jest.Mock).mockResolvedValue({ id: 'u1', role, emailVerified: true });
  await useAppStore.getState().setActiveExperience('customer');
  let home: string | null = null;
  const stop = useAuthStore.subscribe(({ status, user }) => {
    if (status === 'authenticated') home ??= homeForRole(user?.role, useAppStore.getState().activeExperience);
  });
  await useAuthStore.getState().signIn(tokens);
  stop();
  return home;
}

it('sends a provider to the workspace, even after looking around as a client', async () => {
  expect(await homeAtSignIn('PROVIDER')).toBe('/provider');
});

it('sends a client to the client home', async () => {
  expect(await homeAtSignIn('CLIENT')).toBe('/home');
});
