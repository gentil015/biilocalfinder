import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';

const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
const mockOthers = jest.fn();
jest.mock('@/src/hooks/queries', () => ({ useProviderSearch: (params: unknown) => mockOthers(params) }));
jest.mock('@/src/components/domain/ProviderCard', () => ({ ProviderCard: () => null }));
jest.mock('@/src/services/api/endpoints/promise', () => ({ promiseApi: { find: jest.fn(), ask: jest.fn() } }));
jest.mock('@/src/services/api/endpoints/price-guide', () => ({ priceGuideApi: { published: jest.fn() } }));

import Prices from '@/app/prices';
import { PricesLink, UsualPrice } from '@/src/components/domain/PriceGuide';
import { BookingPromise } from '@/src/components/domain/Promise';
import { I18nProvider } from '@/src/i18n';
import { routeForNotification } from '@/src/navigation/notification-routes';
import { priceGuideApi } from '@/src/services/api/endpoints/price-guide';
import { promiseApi } from '@/src/services/api/endpoints/promise';
import { ThemeProvider } from '@/src/theme/ThemeProvider';

const open = (element: ReactElement) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { gcTime: Infinity, retry: false }, mutations: { gcTime: Infinity } } })}>
      <ThemeProvider>
        <I18nProvider>{element}</I18nProvider>
      </ThemeProvider>
    </QueryClientProvider>,
  );
const find = promiseApi.find as jest.Mock;
const ask = promiseApi.ask as jest.Mock;
const published = priceGuideApi.published as jest.Mock;
const job = { bookingId: 'b1', status: 'COMPLETED', providerId: 'p1', serviceId: 's1', description: 'Paint my room', place: 'Remera' };

beforeEach(() => {
  jest.clearAllMocks();
  mockOthers.mockReturnValue({ data: { items: [{ id: 'p1', businessName: 'Same one' }, { id: 'p2', businessName: 'Another' }] } });
});

describe('the promise on a booking', () => {
  it('needs a reason, sends it, then offers other providers', async () => {
    find.mockResolvedValue({ reasons: ['BAD_WORK', 'NO_SHOW'], claim: null });
    ask.mockResolvedValue({ reasons: [], claim: { reason: 'BAD_WORK', status: 'NEW', createdAt: '2026-12-29T10:00:00Z' } });
    await open(<BookingPromise job={job} />);
    await fireEvent.press(await screen.findByLabelText('Ask for another provider'));
    expect(await screen.findByText('Choose what happened.')).toBeTruthy();
    expect(ask).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByLabelText('The work is bad'));
    await fireEvent.press(screen.getByLabelText('Ask for another provider'));
    await waitFor(() => expect(ask).toHaveBeenCalledWith('b1', { reason: 'BAD_WORK', note: undefined }));
    expect(await screen.findByText('We got your request')).toBeTruthy();
    // Never the provider the client had a problem with.
    expect(screen.queryByLabelText('Ask for a price: Same one')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Ask for a price: Another'));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: '/request/new',
      params: { providerId: 'p2', serviceId: 's1', description: 'Paint my room', locationLabel: 'Remera' },
    });
  });

  it('shows nothing when it cannot be used', async () => {
    find.mockResolvedValue({ reasons: [], claim: null });
    await open(<BookingPromise job={job} />);
    await waitFor(() => expect(find).toHaveBeenCalled());
    expect(screen.queryByText('The BII Promise')).toBeNull();
  });
});

describe('the price guide', () => {
  const price = {
    serviceId: 's1', name: 'Exterior painting', category: { slug: 'painting', name: 'Painting' }, unit: 'JOB',
    low: 90000, high: 150000, currency: 'RWF', withoutParts: true, checkedAt: '2026-12-29T10:00:00Z',
  };

  it('lists the published prices and starts a request', async () => {
    published.mockResolvedValue([price]);
    await open(<Prices />);
    expect(await screen.findByText(/90,000 – .*150,000 for the whole job/)).toBeTruthy();
    expect(screen.getByText('Checked: 12/2026')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Ask for a price: Exterior painting'));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/request/new', params: { serviceId: 's1' } });
  });

  it('stays away until there is a price', async () => {
    published.mockResolvedValue([]);
    await open(<><PricesLink /><UsualPrice serviceId="s1" /></>);
    await waitFor(() => expect(published).toHaveBeenCalled());
    expect(screen.queryByText('What services cost in Kigali')).toBeNull();
    expect(screen.queryByText('What it usually costs in Kigali')).toBeNull();
  });
});

it('opens the two pages from an alert', () => {
  expect(routeForNotification({ actionUrl: 'https://biilocalfinder.com/promise' })).toBe('/promise');
  expect(routeForNotification({ actionUrl: 'https://biilocalfinder.com/prices' })).toBe('/prices');
});
