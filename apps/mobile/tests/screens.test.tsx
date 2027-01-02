import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ComponentType } from 'react';

const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn() };
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
  useFocusEffect: jest.fn(),
}));

const mockQuery = (data: unknown) => ({ data, isLoading: false, isError: false, isRefetching: false, refetch: jest.fn() });
const mockData: Record<string, unknown> = {};
jest.mock('@/src/hooks/queries', () => ({
  useSignedIn: () => true,
  queryKeys: {
    myRequests: ['mine'], incomingRequests: ['incoming'], favorites: ['fav'], providerProfile: ['pp'],
    subscriptions: ['subs'], subscriptionPayments: ['subs', 'payments'],
  },
  ...Object.fromEntries(
    ['useCategories', 'useMyRequests', 'useProviderSearch', 'useIncomingRequests', 'useConversations', 'useBookings', 'useOfferings', 'useLicences', 'useProviderProfile', 'useServices', 'useProvider', 'useProviderReviews', 'useReviewSummary', 'usePastClients', 'useNotifications', 'useFavorites', 'useServiceSearch', 'useMySubscription', 'useSubscriptionUsage', 'useSubscriptionPayments'].map(
      (name) => [name, () => mockQuery(mockData[name])],
    ),
  ),
}));
const mockCreate = jest.fn();
jest.mock('@/src/services/api/endpoints/price-guide', () => ({ priceGuideApi: { published: jest.fn().mockResolvedValue([]) } }));
jest.mock('@/src/services/api/endpoints/promise', () => ({ promiseApi: { find: jest.fn().mockResolvedValue({ reasons: [], claim: null }) } }));
jest.mock('@/src/services/api/endpoints/requests', () => ({
  requestsApi: {
    create: (dto: unknown) => mockCreate(dto),
    decline: jest.fn(),
    booking: () => mockBooking(),
    bookingReview: () => mockReview(),
    updateBookingStatus: (...args: unknown[]) => mockMove(...args),
    createReview: (...args: unknown[]) => mockSendReview(...args),
  },
}));
const mockBooking = jest.fn();
const mockReview = jest.fn();
const mockMove = jest.fn();
const mockSendReview = jest.fn();
const mockPlans = jest.fn();
const mockPaymentStatus = jest.fn();
jest.mock('@/src/services/api/endpoints/subscriptions', () => ({
  subscriptionsApi: {
    plans: (kind: unknown) => mockPlans(kind),
    paymentStatus: (id: unknown) => mockPaymentStatus(id),
  },
}));
jest.mock('@/src/services/api/endpoints/users', () => ({
  clientsApi: { me: async () => ({ user: { firstName: 'Aline', lastName: 'M' } }) },
  usersApi: {},
}));
jest.mock('@/src/services/api/endpoints/parity-customer', () => ({ parityCustomerApi: { preferences: async () => ({}) } }));
jest.mock('@/src/hooks/useLocation', () => ({ useCurrentLocation: () => ({ location: null, refresh: jest.fn() }) }));
jest.mock('@/src/components/ui/Toast', () => ({ useToast: () => ({ showToast: jest.fn() }) }));

import CustomerHome from '@/app/(customer)/(tabs)/home';
import ProviderHome from '@/app/(provider)/provider/(tabs)/index';
import ProviderRequests from '@/app/(provider)/provider/(tabs)/requests';
import Search from '@/app/(customer)/(tabs)/explore';
import ClientAccount from '@/app/(customer)/(tabs)/profile';
import Plan from '@/app/(provider)/provider/subscription';
import ProviderAccount from '@/app/(provider)/provider/(tabs)/profile';
import Booking from '@/app/booking/[id]';
import ProviderPage from '@/app/provider/[id]';
import NewRequest from '@/app/request/new';
import MyJobs from '@/app/(customer)/(tabs)/requests';
import { I18nProvider } from '@/src/i18n';
import { useAuthStore } from '@/src/stores/auth.store';
import { ThemeProvider } from '@/src/theme/ThemeProvider';
import { isoDate } from '@/src/utils/format';

// No clean-up timers, or the test run would wait five minutes for them.
const client = () => new QueryClient({ defaultOptions: { queries: { gcTime: Infinity, retry: false }, mutations: { gcTime: Infinity } } });

const open = (Component: ComponentType) =>
  render(
    <QueryClientProvider client={client()}>
      <ThemeProvider>
        <I18nProvider>
          <Component />
        </I18nProvider>
      </ThemeProvider>
    </QueryClientProvider>,
  );

const fresh = {
  id: 'r1',
  title: 'Leaking tap',
  status: 'OPEN',
  quotes: [],
  booking: null,
  preferredDate: '2030-01-02',
  client: { firstName: 'Aline' },
  conversationId: 'c1',
};
const finished = { ...fresh, id: 'r2', title: 'Old job', status: 'BOOKED', booking: { id: 'b2', status: 'COMPLETED' } };

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  useAuthStore.setState({ status: 'loading', user: null });
  for (const key of Object.keys(mockData)) delete mockData[key];
});

describe('client home', () => {
  it('hands own words or an example to the AI', async () => {
    await open(CustomerHome);
    await fireEvent.press(screen.getByLabelText('Find for me'));
    expect(mockRouter.push).toHaveBeenLastCalledWith('/find');
    await fireEvent.changeText(screen.getByLabelText(/plumber/), ' plumber & painter ');
    await fireEvent.press(screen.getByLabelText('Find for me'));
    expect(mockRouter.push).toHaveBeenLastCalledWith({ pathname: '/find', params: { q: 'plumber & painter' } });
    await fireEvent.press(screen.getByLabelText('I need someone to edit my video'));
    expect(mockRouter.push).toHaveBeenLastCalledWith({ pathname: '/find', params: { q: 'I need someone to edit my video' } });
  });

  it('sends a few words to search and a sentence to the AI', async () => {
    await open(CustomerHome);
    const box = screen.getByLabelText(/plumber/);
    await fireEvent.changeText(box, 'plumber');
    await fireEvent(box, 'submitEditing');
    expect(mockRouter.push).toHaveBeenLastCalledWith({ pathname: '/explore', params: { q: 'plumber' } });
    await fireEvent.changeText(box, 'my kitchen tap is leaking badly');
    await fireEvent(box, 'submitEditing');
    expect(mockRouter.push).toHaveBeenLastCalledWith({ pathname: '/find', params: { q: 'my kitchen tap is leaking badly' } });
  });
});

describe('search with nobody found', () => {
  it('offers to ask for the work the search is about', async () => {
    mockParams = { q: 'imbyino' };
    mockData.useProviderSearch = { items: [], total: 0, trades: [{ slug: 'events-dance-and-culture', name: 'Dance and culture', serviceId: 's1' }] };
    await open(Search);
    await fireEvent.press(screen.getByLabelText('Ask for a price: Dance and culture'));
    expect(mockRouter.push).toHaveBeenLastCalledWith({ pathname: '/request/new', params: { serviceId: 's1' } });
  });
});

describe('provider home', () => {
  it('puts the people waiting for a reply first', async () => {
    mockData.useIncomingRequests = [fresh, finished];
    await open(ProviderHome);
    expect(screen.getByText('New requests (1)')).toBeTruthy();
    expect(screen.queryByText('Old Job')).toBeNull();
    await fireEvent.press(screen.getByLabelText(/Send my price/));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/provider/request/[id]', params: { id: 'r1' } });
  });
});

describe('provider requests', () => {
  it('never offers to price or skip a finished job', async () => {
    mockData.useIncomingRequests = [fresh, finished];
    await open(ProviderRequests);
    expect(screen.getByLabelText('Send my price')).toBeTruthy();
    expect(screen.getByLabelText('Skip')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Past (1)'));
    expect(screen.queryByLabelText('Send my price')).toBeNull();
    expect(screen.queryByLabelText('Skip')).toBeNull();
    expect(screen.getByLabelText('Open booking')).toBeTruthy();
  });
});

describe('new request', () => {
  const fill = async () => {
    await fireEvent.press(screen.getByLabelText('Choose a service'));
    await fireEvent.press(screen.getByLabelText('Leak repair'));
    await fireEvent.changeText(screen.getByLabelText(/kitchen tap/), 'The sink leaks');
    await fireEvent.changeText(screen.getByLabelText(/Remera/), 'Remera, Kigali');
    await fireEvent.press(screen.getByLabelText('Tomorrow'));
  };
  beforeEach(() => {
    mockData.useServices = [
      { id: 's1', name: 'Leak repair' },
      { id: 's2', name: 'Boiler repair' },
    ];
    mockCreate.mockResolvedValue({ id: 'r9' });
  });

  it('says what is missing on one page, then sends the answers', async () => {
    await open(NewRequest);
    await fireEvent.press(screen.getByLabelText('Send request'));
    expect(screen.getAllByRole('alert')).toHaveLength(4);
    await fill();
    expect(screen.queryAllByRole('alert')).toHaveLength(0);
    expect(mockCreate).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText('Send request'));
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith({ pathname: '/request/[id]', params: { id: 'r9' } }));
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({ serviceId: 's1', title: 'Leak repair', description: 'The sink leaks', locationNote: 'Remera, Kigali', isPublic: true }),
    );
  });

  it('picks a day months ahead in the calendar', async () => {
    // Only the date is fixed: on the last days of a month the calendar opens on the next one.
    jest.useFakeTimers({
      now: new Date(2027, 0, 12, 10),
      doNotFake: ['hrtime', 'nextTick', 'performance', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'setImmediate', 'clearImmediate', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'],
    });
    await open(NewRequest);
    await fill();
    await fireEvent.press(screen.getByLabelText('Pick a day'));
    expect(screen.getByLabelText('Month before')).toBeDisabled();
    for (let month = 0; month < 3; month += 1) await fireEvent.press(screen.getByLabelText('Next month'));
    const now = new Date();
    const wanted = new Date(now.getFullYear(), now.getMonth() + 3, 15);
    await fireEvent.press(screen.getByLabelText(new Intl.DateTimeFormat('en', { dateStyle: 'full' }).format(wanted)));
    await fireEvent.press(screen.getByLabelText('Send request'));
    await waitFor(() => expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({ preferredDate: isoDate(wanted) })));
    jest.useRealTimers();
  });

  it('lets a guest write it all, makes the account, and keeps every answer', async () => {
    await act(async () => useAuthStore.setState({ status: 'anonymous', user: null }));
    const page = await open(NewRequest);
    expect(screen.queryByLabelText('Add photos')).toBeNull();
    await fill();
    await fireEvent.press(screen.getByLabelText('Send request'));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/register', params: { redirect: '/request/new?draft=1' } });
    expect(mockCreate).not.toHaveBeenCalled();
    await page.unmount();

    await act(async () => useAuthStore.setState({ status: 'authenticated' }));
    mockParams = { draft: '1' };
    await open(NewRequest);
    expect(screen.getByText(/Your account is ready/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Send request'));
    await waitFor(() => expect(mockCreate).toHaveBeenCalled());
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({ serviceId: 's1', description: 'The sink leaks', locationNote: 'Remera, Kigali', isPublic: true }),
    );
  });
});

describe('without an account', () => {
  it('shows the way in on home, jobs and account, and asks the server for nothing private', async () => {
    await act(async () => useAuthStore.setState({ status: 'anonymous', user: null }));
    await open(CustomerHome);
    expect(screen.getByText('Find someone good for the job')).toBeTruthy();
    expect(screen.queryByLabelText('Notifications')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Sign in'));
    expect(mockRouter.push).toHaveBeenLastCalledWith('/login');
    await screen.unmount();
    await open(MyJobs);
    await fireEvent.press(screen.getByLabelText('Make a free account'));
    expect(mockRouter.push).toHaveBeenLastCalledWith({ pathname: '/register', params: { redirect: '/requests' } });
    await screen.unmount();
    await open(ClientAccount);
    expect(screen.getByText('You are looking without an account')).toBeTruthy();
    expect(screen.queryByText('Sign out')).toBeNull();
  });
});

describe('booking', () => {
  const booking = { id: 'b1', requestId: 'r1', providerId: 'p1', status: 'IN_PROGRESS', viewerRole: 'PROVIDER', agreedPrice: 5000, currency: 'RWF', statusHistory: [] };

  it('lets a provider finish a started job', async () => {
    mockParams = { id: 'b1' };
    mockBooking.mockResolvedValue(booking);
    mockReview.mockResolvedValue({ canReview: false });
    mockMove.mockResolvedValue({});
    await open(Booking);
    await fireEvent.press(await screen.findByLabelText('Mark as finished'));
    await waitFor(() => expect(mockMove).toHaveBeenCalledWith('b1', 'COMPLETED'));
    expect(screen.queryByLabelText('Cancel this booking')).toBeNull();
  });

  it('asks a client for stars before sending a review', async () => {
    mockParams = { id: 'b1' };
    mockBooking.mockResolvedValue({ ...booking, status: 'COMPLETED', viewerRole: 'CLIENT' });
    mockReview.mockResolvedValue({ canReview: true });
    mockSendReview.mockResolvedValue({});
    await open(Booking);
    await fireEvent.press(await screen.findByLabelText('Send review'));
    expect(mockSendReview).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText('4 / 5'));
    await fireEvent.press(screen.getAllByLabelText('More details')[0]);
    await fireEvent.press(screen.getByLabelText(/quality: 5 \/ 5/i));
    await fireEvent.press(screen.getByLabelText('Send review'));
    await waitFor(() => expect(mockSendReview).toHaveBeenCalledWith('b1', expect.objectContaining({ rating: 4, qualityRating: 5 })));
  });
});

describe('plan', () => {
  const free = { id: 'f', name: 'FREE', price: 0, currency: 'RWF', workspaceType: 'INDIVIDUAL', entitlements: [{ id: 'e', featureKey: 'max_active_services', numericValue: 3 }] };
  const paid = { ...free, id: 's', name: 'STANDARD', price: 3000 };

  it('explains the plans but sells nothing, as Google Play asks', async () => {
    mockData.useSubscriptionUsage = { plan: free, publishedServices: 1, maxActiveServices: 3 };
    mockPlans.mockResolvedValue([paid, free]);
    await open(Plan);
    await screen.findByText('Standard');
    expect(mockPlans).toHaveBeenCalledWith('INDIVIDUAL');
    expect(screen.getByText('You cannot change your plan in this app.')).toBeTruthy();
    expect(screen.queryByLabelText(/choose this plan|ask for this plan|renew|support@/i)).toBeNull();
  });
});

describe('a payment still waiting', () => {
  it('can be checked again', async () => {
    const plan = { id: 'f', name: 'FREE', price: 0, currency: 'RWF', entitlements: [] };
    mockData.useSubscriptionUsage = { plan, publishedServices: 0, maxActiveServices: 3 };
    mockData.useSubscriptionPayments = [{ id: 't1', amount: 3000, currency: 'RWF', paymentStatus: 'PENDING', createdAt: '2026-01-01', plan }];
    mockPlans.mockResolvedValue([plan]);
    mockPaymentStatus.mockResolvedValue({ paymentStatus: 'SUCCEEDED' });
    await open(Plan);
    await fireEvent.press(await screen.findByLabelText(/check payment/i));
    await waitFor(() => expect(mockPaymentStatus).toHaveBeenCalledWith('t1'));
  });
});

describe('provider page', () => {
  it('asks for a price for the chosen service', async () => {
    mockParams = { id: 'p1' };
    mockData.useProvider = {
      id: 'p1', businessName: 'Keza Plumbing', verificationStatus: 'VERIFIED', yearsOfExperience: 4, serviceAreas: [],
      serviceOfferings: [{ id: 'o1', serviceId: 's1', title: 'Leak repair', basePrice: 5000, currency: 'RWF', pricingType: 'FIXED' }],
    };
    await open(ProviderPage);
    expect(screen.getByText('Leak Repair')).toBeTruthy();
    await fireEvent.press(screen.getAllByLabelText('Ask for a price')[0]);
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/request/new', params: { providerId: 'p1', serviceOfferingId: 'o1', serviceId: 's1' } });
    await fireEvent.press(screen.getByLabelText('Message'));
    expect(mockRouter.push).not.toHaveBeenCalledWith(expect.objectContaining({ pathname: '/messages/[id]' }));
  });
});

describe('search', () => {
  it('shows results, and compare only after asking for it', async () => {
    mockData.useProviderSearch = { total: 1, items: [{ id: 'p1', businessName: 'Keza Plumbing', verificationStatus: 'VERIFIED', availabilityStatus: 'AVAILABLE' }] };
    await open(Search);
    expect(screen.getByText('Results (1)')).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: /Keza/ })).toBeNull();
    await fireEvent.press(screen.getByLabelText(/^Filters/));
    await fireEvent.press(screen.getByLabelText('More details'));
    await fireEvent.press(screen.getByLabelText('Compare'));
    expect(screen.getByRole('checkbox', { name: /Keza/ })).toBeTruthy();
  });
});

describe('account tabs', () => {
  it('opens the pages behind each row', async () => {
    await open(ClientAccount);
    await fireEvent.press(screen.getByLabelText('People you follow'));
    expect(mockRouter.push).toHaveBeenLastCalledWith('/favorites');
    expect(screen.getByLabelText('Sign out')).toBeTruthy();
  });
  it('shows a provider what clients see', async () => {
    mockData.useProviderProfile = { id: 'p1', businessName: 'Keza', onboardingStep: 'COMPLETED', verificationStatus: 'VERIFIED' };
    await open(ProviderAccount);
    await fireEvent.press(screen.getByLabelText('What clients see'));
    expect(mockRouter.push).toHaveBeenLastCalledWith({ pathname: '/provider/[id]', params: { id: 'p1' } });
  });
});
