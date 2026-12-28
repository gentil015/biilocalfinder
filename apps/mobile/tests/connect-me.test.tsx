import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ComponentType } from 'react';

const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn() };
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => mockParams }));

let mockUser: unknown = null;
jest.mock('@/src/stores/auth.store', () => ({
  useAuthStore: Object.assign((pick: (state: unknown) => unknown) => pick({ user: mockUser, status: 'anonymous' }), {
    getState: () => ({ user: mockUser }),
  }),
}));
let mockSaved: unknown = null;
jest.mock('@/src/stores/app.store', () => ({ useAppStore: (pick: (state: unknown) => unknown) => pick({ selectedLocation: mockSaved }) }));
jest.mock('@/src/hooks/useLocation', () => ({ useCurrentLocation: () => ({ location: null, loading: false, error: null, refresh: jest.fn() }) }));

const mockFind = jest.fn();
jest.mock('@/src/services/api/endpoints/discovery', () => ({ discoveryApi: { findForMe: (dto: unknown) => mockFind(dto) } }));
const mockSuggest = jest.fn();
jest.mock('@/src/services/api/endpoints/parity-customer', () => ({ parityCustomerApi: { suggestBooking: (dto: unknown) => mockSuggest(dto) } }));
const mockChat = jest.fn();
jest.mock('@/src/services/api/endpoints/messaging', () => ({ messagingApi: { createConversation: (...args: unknown[]) => mockChat(...args) } }));
const mockCreate = jest.fn();
jest.mock('@/src/services/api/endpoints/requests', () => ({ requestsApi: { create: (dto: unknown) => mockCreate(dto) } }));
const mockServices = [{ id: 's-wedding', name: 'Wedding photography' }, { id: 's-event', name: 'Event photography' }];
const mockProvider = { businessName: 'Moshe Studio', serviceOfferings: [{ id: 'o1', serviceId: 's-event' }] };
jest.mock('@/src/hooks/queries', () => ({
  queryKeys: { myRequests: ['mine'] },
  useServices: () => ({ data: mockServices }),
  useServiceSearch: ({ q }: { q?: string }) => ({ data: q === 'umufotozi' ? { items: [mockServices[0]] } : undefined }),
  useProvider: (id?: string) => ({ data: id ? mockProvider : undefined }),
}));

import FindForMe from '@/app/find';
import NewRequest from '@/app/request/new';
import { I18nProvider } from '@/src/i18n';
import { ThemeProvider } from '@/src/theme/ThemeProvider';

const open = (Component: ComponentType) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { gcTime: Infinity } } })}>
      <ThemeProvider>
        <I18nProvider>
          <Component />
        </I18nProvider>
      </ThemeProvider>
    </QueryClientProvider>,
  );

const found = {
  reply: 'These are the closest matches.',
  language: 'en',
  criteria: [{ key: 'location', value: 'Kigali' }],
  filters: { maxPrice: 300000 },
  total: 0,
  page: 1,
  limit: 3,
  providers: [],
  alternatives: [{ id: 'p1', businessName: 'Moshe Studio', matchReasons: ['Serves your area', 'Rated 4.5 (12)'] }],
  suggestions: [],
  serviceId: 's-wedding',
  serviceLabel: 'Wedding photography',
  exact: false,
};

/** Search, then ask for something cheaper, as a client would. */
async function searchTwice() {
  mockParams = { q: 'Wedding photographer in Kigali, 150 guests & 100% outdoors' };
  await open(FindForMe);
  await waitFor(() => expect(screen.getByLabelText('Connect me')).toBeTruthy());
  await fireEvent.changeText(screen.getByLabelText('Refine your search'), 'cheaper');
  await fireEvent(screen.getByLabelText('Refine your search'), 'submitEditing');
  await waitFor(() => expect(mockFind).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(screen.getByLabelText('Connect me')).toBeTruthy());
}

beforeEach(() => {
  jest.clearAllMocks();
  mockUser = { id: 'u1', role: 'CLIENT' };
  mockSaved = null;
  mockFind.mockResolvedValue(found);
  mockCreate.mockResolvedValue({ id: 'r9' });
});

describe('connect me', () => {
  it('prepares a request from the whole conversation and sends nothing', async () => {
    mockSuggest.mockResolvedValue({
      fields: { description: 'Wedding photos for 150 guests.', preferredDate: '2030-01-05', preferredTime: '14:15', budgetMax: 250000 },
    });
    await searchTwice();
    expect(screen.getByText(/Why: Serves your area$/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Connect me'));
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalled());
    expect(mockSuggest).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'cheaper',
        history: [{ role: 'user', text: 'Wedding photographer in Kigali, 150 guests & 100% outdoors' }],
        serviceId: 's-wedding',
        consentToProcess: true,
      }),
    );
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: '/request/new',
      params: {
        providerId: 'p1', prepared: '1', serviceId: 's-wedding', locationLabel: 'Kigali',
        description: 'Wedding photos for 150 guests.', preferredDate: '2030-01-05', preferredTime: '14:15', budgetMax: '250000',
      },
    });
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockChat).not.toHaveBeenCalled();
  });

  it("uses the client's own words when the AI is unavailable", async () => {
    mockSuggest.mockRejectedValue(new Error('down'));
    await searchTwice();
    await fireEvent.press(screen.getByLabelText('Connect me'));
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalled());
    expect(mockRouter.push.mock.calls[0][0].params).toEqual({
      providerId: 'p1', prepared: '1', serviceId: 's-wedding', locationLabel: 'Kigali',
      description: 'Wedding photographer in Kigali, 150 guests & 100% outdoors. cheaper', budgetMax: '300000',
    });
  });

  it('sends a guest to sign in, then back to the prepared request', async () => {
    mockUser = null;
    await searchTwice();
    await fireEvent.press(screen.getByLabelText('Connect me'));
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalled());
    expect(mockSuggest).not.toHaveBeenCalled();
    const { pathname, params } = mockRouter.push.mock.calls[0][0];
    expect(pathname).toBe('/login');
    expect(params.redirect).toBe('/request/new?draft=1');

    mockParams = { draft: '1' };
    await open(NewRequest);
    expect(screen.getByText('Moshe Studio')).toBeTruthy();
    // Only the day is missing, so that page opens first; the words are kept one page back.
    expect(screen.getByText('When and where?')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Go back'));
    expect(screen.getByDisplayValue('Wedding photographer in Kigali, 150 guests & 100% outdoors. cheaper')).toBeTruthy();
  });
});

describe('a prepared request', () => {
  const prepared = {
    providerId: 'p1', prepared: '1', serviceId: 's-wedding', locationLabel: 'Kigali', description: 'Wedding photos',
    preferredDate: '2030-01-05', preferredTime: '14:15', budgetMax: '250000',
  };

  it('finds a service by the name of the person who does it', async () => {
    mockParams = {};
    await open(NewRequest);
    await fireEvent.changeText(screen.getByPlaceholderText('Choose a service'), 'umufotozi');
    await waitFor(() => expect(screen.getByText('Wedding photography')).toBeTruthy());
    expect(screen.queryByText('Event photography')).toBeNull();
  });

  it('shows everything it will send, and never a service the provider does not do', async () => {
    mockParams = prepared;
    mockSaved = { label: 'My home, Huye' };
    await open(NewRequest);
    expect(screen.getByText(/We filled this in/)).toBeTruthy();
    expect(screen.getByText(/Event photography/i)).toBeTruthy();
    expect(screen.queryByText('Wedding photography')).toBeNull();
    expect(screen.getByText('Wedding photos')).toBeTruthy();
    expect(screen.getByText('Kigali')).toBeTruthy();
    expect(screen.getByText(/Jan 5.*14:15/)).toBeTruthy();
    expect(screen.getByText(/250,000/)).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Change: Day'));
    expect(screen.getAllByLabelText(/Jan 5/)[0].props.accessibilityState.selected).toBe(true);
    expect(screen.getByLabelText('14:15').props.accessibilityState.selected).toBe(true);
    expect(screen.getByDisplayValue('250000')).toBeTruthy();
    expect(mockCreate).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByLabelText('Any time'));
    await fireEvent.press(screen.getByLabelText('Next'));
    await fireEvent.press(screen.getByLabelText('Send request'));
    await waitFor(() => expect(mockCreate).toHaveBeenCalled());
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        providerId: 'p1', isPublic: false, serviceId: 's-event', title: 'Event photography', locationNote: 'Kigali',
        preferredDate: '2030-01-05', preferredTime: undefined, budgetMin: undefined, budgetMax: 250000,
      }),
    );
  });

  it('refuses a highest price below the lowest', async () => {
    mockParams = { ...prepared, budgetMin: '300000' };
    await open(NewRequest);
    await fireEvent.press(screen.getByLabelText('Next'));
    expect(screen.getByText('The highest price must be more than the lowest.')).toBeTruthy();
    expect(mockCreate).not.toHaveBeenCalled();
  });
});
