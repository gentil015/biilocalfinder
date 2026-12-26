import { act, screen } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { Text } from 'react-native';

jest.mock('@/src/stores/auth.store', () => ({ useAuthStore: jest.requireActual('zustand').create(() => ({ status: 'anonymous', user: null })) }));
jest.mock('@/src/stores/app.store', () => ({
  useAppStore: jest.requireActual('zustand').create(() => ({ activeExperience: null, onboardingComplete: true })),
}));

import { useGuestGuard, useRoleGuard } from '@/src/hooks/useRoleGuard';
import { useAuthStore } from '@/src/stores/auth.store';

const Page = () => <Text>page</Text>;
const guest = () => { useGuestGuard(); return <Stack />; };
const member = () => { useRoleGuard(['CLIENT', 'PROVIDER']); return <Stack />; };
const set = (state: unknown) => act(async () => (useAuthStore as unknown as { setState: (s: unknown) => void }).setState(state));
const go = (move: () => void) => act(async () => move());

const app = async (initialUrl: string) => {
  await renderRouter(
    {
      _layout: () => <Stack />,
      '(onboarding)/_layout': guest, '(onboarding)/welcome': Page,
      '(auth)/_layout': guest, '(auth)/login': Page, '(auth)/register': Page,
      '(customer)/_layout': member, '(customer)/home': Page,
      notifications: Page,
    },
    { initialUrl },
  );
};
const signedIn = { status: 'authenticated', user: { role: 'CLIENT', emailVerified: true } };
const signedOut = { status: 'anonymous', user: null };

it('lets a person who came from Welcome open other pages', async () => {
  await set(signedOut);
  await app('/welcome');
  await go(() => router.push('/login'));
  await set(signedIn);
  expect(screen).toHavePathname('/home');
  await go(() => router.push('/notifications'));
  expect(screen).toHavePathname('/notifications');
});

it('leaves any page when the session ends, then allows Create an account', async () => {
  await set(signedIn);
  await app('/home');
  await go(() => router.push('/notifications'));
  await set(signedOut);
  expect(screen).toHavePathname('/login');
  await go(() => router.push('/register'));
  expect(screen).toHavePathname('/register');
});
