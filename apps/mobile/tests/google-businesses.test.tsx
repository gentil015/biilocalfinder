import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';

const mockRouter = { push: jest.fn(), back: jest.fn() };
let mockParams: Record<string, string> = {};
const mockApi = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => mockParams }));
jest.mock('@/src/services/api/client', () => ({
  ...jest.requireActual('@/src/services/api/client'),
  apiRequest: (path: string, options: { method?: string; body?: string } = {}) => mockApi(`${options.method ?? 'GET'} ${path}`, options.body ? JSON.parse(options.body) : undefined),
}));

import FindSomeone from '@/app/find-someone';
import { GoogleBusinesses } from '@/src/components/domain/GoogleBusinesses';
import { I18nProvider } from '@/src/i18n';
import { ThemeProvider } from '@/src/theme/ThemeProvider';

const client = () => new QueryClient({ defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } } });
const around = (page: React.ReactElement, queries = client()) => (
  <QueryClientProvider client={queries}><ThemeProvider><I18nProvider>{page}</I18nProvider></ThemeProvider></QueryClientProvider>
);
const items = [1, 2, 3, 4].map((n) => ({ id: `place-number-${n}`, name: `Business ${n}`, address: 'Kigali, Rwanda', url: `https://maps.google.com/?cid=${n}` }));

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  mockApi.mockResolvedValue({ items });
});

it('shows three, says we did not check them, and opens them in Google Maps', async () => {
  const link = jest.spyOn(Linking, 'openURL').mockResolvedValue();
  await render(around(<GoogleBusinesses search={{ q: 'plumber', lat: -1.94412, lng: 30.06189 }} need="plumber" place="Huye" />));
  expect(await screen.findByText('Business 3', {}, { timeout: 3000 })).toBeTruthy();
  expect(mockApi.mock.calls).toEqual([['GET /search/google-businesses?q=plumber&lat=-1.94&lng=30.06', undefined]]);
  expect(screen.getByText('These businesses are not on BII LocalFinder. We have not checked them.')).toBeTruthy();
  expect(screen.queryByText('Business 4')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Show more' }));
  expect(screen.getByText('Business 4')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Open in Google Maps: Business 2'));
  expect(link).toHaveBeenCalledWith('https://maps.google.com/?cid=2');
  await fireEvent.press(screen.getByLabelText('Ask BII to contact them: Business 2'));
  expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/find-someone', params: { googlePlaceId: 'place-number-2', business: 'Business 2', need: 'plumber', place: 'Huye' } });
});

it('asks once after typing, and never without words', async () => {
  const queries = client();
  const view = await render(around(<GoogleBusinesses search={{ q: '' }} />, queries));
  for (const q of ['pl', 'plum', 'plumber']) await view.rerender(around(<GoogleBusinesses search={{ q }} />, queries));
  await screen.findByText('Business 1', {}, { timeout: 3000 });
  expect(mockApi.mock.calls.map(([call]) => call)).toEqual(['GET /search/google-businesses?q=plumber']);
});

it('sends which business they chose', async () => {
  mockParams = { need: 'plumber', place: 'Huye', googlePlaceId: 'place-number-2', business: 'Business 2' };
  mockApi.mockResolvedValue({ ok: true });
  await render(around(<FindSomeone />));
  expect(await screen.findByText('Business 2')).toBeTruthy();
  await fireEvent.changeText(screen.getByPlaceholderText('0788 123 456'), '0788 123 456');
  await fireEvent.press(screen.getByRole('button', { name: 'Contact them for me' }));
  await waitFor(() => expect(mockApi).toHaveBeenCalledWith('POST /find-someone', { need: 'plumber', place: 'Huye', phone: '0788 123 456', googlePlaceId: 'place-number-2' }));
});
