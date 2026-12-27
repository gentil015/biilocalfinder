import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import { Linking } from 'react-native';

const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn() };
let mockParams: Record<string, string> = {};
const mockApi = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => mockParams, Redirect: () => null }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));
jest.mock('@/src/components/ui/Toast', () => ({ useToast: () => ({ showToast: jest.fn() }) }));
jest.mock('@/src/stores/auth.store', () => ({ useAuthStore: (pick: (state: unknown) => unknown) => pick({ status: 'authenticated' }) }));
jest.mock('@/src/services/api/client', () => ({
  apiRequest: (path: string, options: { method?: string; body?: string } = {}) =>
    mockApi(`${options.method ?? 'GET'} ${path}`, options.body ? JSON.parse(options.body) : undefined),
  toQueryString: () => '',
}));

import BoardScreen from '@/app/board/[id]';
import FindSomeone from '@/app/find-someone';
import Invite from '@/app/invite';
import PlanScreen from '@/app/plan/[id]';
import PlanItemScreen from '@/app/plan/item';
import PlanForm from '@/app/plan/new';
import Reminders from '@/app/reminders';
import { WeekCard } from '@/src/components/domain/WeekCard';
import { daysLeft } from '@/src/features/plans/use-plans';
import { I18nProvider } from '@/src/i18n';
import { ThemeProvider } from '@/src/theme/ThemeProvider';

const open = (page: ReactElement) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { gcTime: Infinity, retry: false }, mutations: { gcTime: Infinity } } })}>
      <ThemeProvider><I18nProvider>{page}</I18nProvider></ThemeProvider>
    </QueryClientProvider>,
  );
/** Answers by "METHOD /path"; any other call fails the test. */
const answers = (table: Record<string, unknown>) =>
  mockApi.mockImplementation((call: string) => (call in table ? Promise.resolve(table[call]) : Promise.reject(new Error(`No answer for ${call}`))));

const photo = { slug: 'photo', id: 'cat', name: 'Photography', providers: 1, service: { id: 's1', name: 'Wedding photography' } };
const plan = {
  id: 'p', kind: 'WEDDING', date: '2027-03-20', guests: 150, place: 'Kigali', agreed: [{ currency: 'RWF', amount: 150000 }], more: ['cleaning'],
  items: [
    { id: 'i1', key: 'photography', name: null, state: 'open', category: photo },
    { id: 'i2', key: 'mc', name: null, state: 'open', category: null },
    { id: 'i3', key: 'catering', name: null, state: 'prices', prices: 2, requestId: 'r3', category: photo },
    { id: 'i4', key: 'dj', name: null, state: 'booked', bookingId: 'b4', requestId: 'r4', providerName: 'DJ Sam', price: 150000, currency: 'RWF', category: photo },
  ],
};

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
});

describe('event plan', () => {
  it('leads each thing to its next step', async () => {
    mockParams = { id: 'p' };
    answers({ 'GET /plans/p': plan });
    await open(<PlanScreen />);
    await fireEvent.press(await screen.findByLabelText('Photographer. See who can do it'));
    expect(mockRouter.push).toHaveBeenLastCalledWith({ pathname: '/plan/item', params: { plan: 'p', item: 'i1' } });
    await fireEvent.press(screen.getByLabelText('Food and drinks. Prices to look at: 2'));
    expect(mockRouter.push).toHaveBeenLastCalledWith({ pathname: '/request/[id]', params: { id: 'r3' } });
    await fireEvent.press(screen.getByLabelText(/^DJ and music\. DJ Sam/));
    expect(mockRouter.push).toHaveBeenLastCalledWith({ pathname: '/booking/[id]', params: { id: 'b4' } });
    expect(screen.getByLabelText('MC. Not on BII LocalFinder yet')).toBeTruthy();
    expect(screen.getByText('1 / 4')).toBeTruthy();
  });

  it('writes the event in the request', async () => {
    mockParams = { plan: 'p', item: 'i1' };
    answers({ 'GET /plans/p': plan, 'GET /search/providers': { items: [], total: 0 } });
    await open(<PlanItemScreen />);
    await fireEvent.press(await screen.findByLabelText('Ask everyone for a price'));
    const { params } = mockRouter.push.mock.calls.at(-1)[0];
    expect(params).toMatchObject({ planItemId: 'i1', serviceId: 's1', preferredDate: '2027-03-20', locationLabel: 'Kigali', isPublic: 'true' });
    expect(params.description).toBe('Wedding, March 20, 2027, Guests: 150. Needed: Photographer.');
  });

  it('refuses a day that does not exist', async () => {
    answers({ 'POST /plans': { ...plan, id: 'new' } });
    await open(<PlanForm />);
    await fireEvent.changeText(screen.getByPlaceholderText('20/03/2027'), '31022027');
    await fireEvent.press(screen.getByLabelText('Make my list'));
    expect(screen.getByText(/This day is not right/)).toBeTruthy();
    expect(mockApi).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByPlaceholderText('20/03/2027'), '20032027');
    await fireEvent.changeText(screen.getByPlaceholderText('150'), '150');
    await fireEvent.press(screen.getByLabelText('Make my list'));
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith({ pathname: '/plan/[id]', params: { id: 'new' } }));
    expect(mockApi).toHaveBeenCalledWith('POST /plans', { kind: 'WEDDING', date: '2027-03-20', guests: 150, place: null });
  });

  it('counts whole days', () => {
    const now = new Date(2027, 2, 18, 23, 30);
    expect([daysLeft('2027-03-20', now), daysLeft('2027-03-18', now), daysLeft('2027-03-17', now), daysLeft(null)]).toEqual([2, 0, null, null]);
  });
});

it('shares an album and takes a photo out', async () => {
  mockParams = { id: 'b' };
  const whatsapp = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never);
  const item = { id: 'x', url: 'https://f/x.jpg', title: 'Tent', category: null, saved: true, provider: { id: 'p1', businessName: 'Ineza', rating: 0, reviewCount: 0, verified: false } };
  answers({
    'GET /boards/b': { id: 'b', name: 'My wedding', link: null, items: [item] },
    'POST /boards/b/share': { link: 'https://biilocalfinder.com/boards/tok' },
    'DELETE /boards/b/photos/x': { has: false },
  });
  await open(<BoardScreen />);
  await fireEvent.press(await screen.findByLabelText('Share on WhatsApp'));
  await waitFor(() => expect(whatsapp).toHaveBeenCalled());
  const url = decodeURIComponent(whatsapp.mock.calls[0][0]);
  expect(url).toContain('https://wa.me/?text=');
  expect(url).toContain('My wedding');
  expect(url).toContain('https://biilocalfinder.com/boards/tok');
  await fireEvent.press(screen.getByLabelText('Take out of the album: Tent'));
  await waitFor(() => expect(mockApi).toHaveBeenCalledWith('DELETE /boards/b/photos/x', undefined));
});

it('asks us to find someone, once there is a number', async () => {
  mockParams = { need: 'plumber', place: 'Huye' };
  answers({ 'POST /find-someone': { ok: true } });
  await open(<FindSomeone />);
  expect(await screen.findByRole('button', { name: 'Find someone for me' })).toBeDisabled();
  await fireEvent.changeText(screen.getByPlaceholderText('0788 123 456'), '0788 123 456');
  await fireEvent.press(screen.getByRole('button', { name: 'Find someone for me' }));
  expect(await screen.findByText('We got it')).toBeTruthy();
  expect(mockApi).toHaveBeenCalledWith('POST /find-someone', { need: 'plumber', place: 'Huye', phone: '0788 123 456' });
});

it('makes a home reminder from an idea', async () => {
  answers({ 'GET /home-reminders': [], 'POST /home-reminders': { id: 'r' } });
  await open(<Reminders />);
  await fireEvent.press(await screen.findByLabelText('Clean the water tank'));
  await fireEvent.press(screen.getByLabelText('Every 3 months'));
  await fireEvent.press(screen.getByLabelText('Save'));
  await waitFor(() => expect(mockApi).toHaveBeenCalledWith('POST /home-reminders', { title: 'Clean the water tank', everyMonths: 3 }));
});

it('shows the friends who came, and says when a code does not work', async () => {
  answers({
    'POST /referrals/me/code': {}, 'POST /referrals/track': { ok: false },
    'GET /referrals/me/stats': { code: 'AB12', link: 'https://biilocalfinder.com/register?ref=AB12', total: 3, booked: 1 },
  });
  await open(<Invite />);
  expect(await screen.findByText('AB12')).toBeTruthy();
  await fireEvent.changeText(screen.getByPlaceholderText('Friend’s code'), 'zz');
  await fireEvent.press(screen.getByLabelText('Use the code'));
  expect(await screen.findByText(/This code does not work/)).toBeTruthy();
});

it('gives a provider one goal for the week', async () => {
  answers({ 'GET /weekly-goal': { people: 12, before: 4, goal: { step: 'photos', left: 2, total: 3 } } });
  await open(<WeekCard />);
  expect(await screen.findByText('People who saw your page this week: 12')).toBeTruthy();
  expect(screen.getByText('Photos to add this week: 2')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Do it now'));
  expect(mockRouter.push).toHaveBeenCalledWith('/provider/portfolio');
});
