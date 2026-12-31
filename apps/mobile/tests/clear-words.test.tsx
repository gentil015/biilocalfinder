import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ComponentType } from 'react';

const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), dismissTo: jest.fn() };
let mockParams: Record<string, string> = {};
let mockUser: Record<string, unknown> = { id: 'me', role: 'PROVIDER' };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => mockParams, useSegments: () => [], useFocusEffect: jest.fn() }));
jest.mock('expo-image', () => {
  const { View } = jest.requireActual('react-native');
  return { Image: (props: Record<string, unknown>) => <View {...props} testID="photo" /> };
});
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock('@/src/hooks/useRoleGuard', () => ({ useRoleGuard: () => ({ ready: true }) }));
jest.mock('@/src/hooks/useLocation', () => ({ useCurrentLocation: () => ({ location: null, loading: false, error: null, refresh: jest.fn() }) }));
jest.mock('@/src/features/messaging/useMessagingSocket', () => ({ useMessagingSocket: jest.fn() }));
jest.mock('@/src/components/ui/Toast', () => ({ useToast: () => ({ showToast: jest.fn() }) }));
jest.mock('@/src/stores/auth.store', () => ({ useAuthStore: (pick: (state: unknown) => unknown) => pick({ user: mockUser, status: 'authenticated' }) }));

const mockData: Record<string, unknown> = {};
const mockHook = (name: string) => () => ({
  data: mockData[name], isSuccess: Boolean(mockData[name]), isPending: false, isLoading: false, isError: false, isRefetching: false, refetch: jest.fn(),
});
jest.mock('@/src/hooks/queries', () => ({
  queryKeys: { onboarding: ['o'], providerProfile: ['p'], offerings: ['f'], subscriptionUsage: ['u'], conversations: ['c'] },
  useOnboarding: () => mockHook('onboarding')(),
  useOfferings: () => mockHook('offerings')(),
  useProviderProfile: () => mockHook('profile')(),
  useProvider: () => mockHook('provider')(),
  useConversations: () => mockHook('conversations')(),
}));
const mockApi: Record<string, jest.Mock> = {};
function mockEndpoints() {
  return new Proxy({}, { get: (_, name: string) => (...args: unknown[]) => (mockApi[name] ?? jest.fn())(...args) });
}
jest.mock('@/src/services/api/endpoints/provider', () => ({ providerApi: mockEndpoints() }));
jest.mock('@/src/services/api/endpoints/parity-provider', () => ({ parityProviderApi: mockEndpoints() }));
jest.mock('@/src/services/api/endpoints/discovery', () => ({ discoveryApi: mockEndpoints() }));
jest.mock('@/src/services/api/endpoints/files', () => ({ filesApi: mockEndpoints() }));
jest.mock('@/src/services/api/endpoints/parity-customer', () => ({
  ...jest.requireActual('@/src/services/api/endpoints/parity-customer'),
  parityCustomerApi: mockEndpoints(),
}));

import Setup from '@/app/(provider)/provider/onboarding';
import WhereIWork from '@/app/(provider)/provider/service-areas';
import Messages from '@/app/messages';
import Reports from '@/app/reports';
import { Avatar } from '@/src/components/ui/Badges';
import { needsStars, type ClientJob } from '@/src/features/jobs/use-client-jobs';
import { I18nProvider } from '@/src/i18n';
import { serviceNameIn } from '@/src/i18n/service-names';
import { normalizeProvider } from '@/src/services/api/normalizers';
import { ThemeProvider } from '@/src/theme/ThemeProvider';
import { bookedDay } from '@/src/utils/now';

const open = (Component: ComponentType) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { gcTime: Infinity, retry: false }, mutations: { gcTime: Infinity } } })}>
      <ThemeProvider>
        <I18nProvider>
          <Component />
        </I18nProvider>
      </ThemeProvider>
    </QueryClientProvider>,
  );
const press = async (label: string | RegExp) => fireEvent.press(await screen.findByLabelText(label));
const type = async (label: string | RegExp, text: string) => fireEvent.changeText((await screen.findAllByLabelText(label)).at(-1)!, text);
const kimironko = { label: 'Kimironko', city: 'Kigali', latitude: -1.93, longitude: 30.12 };

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  mockUser = { id: 'me', role: 'PROVIDER' };
  for (const store of [mockData, mockApi]) for (const key of Object.keys(store)) delete store[key];
});

describe('a job after it was booked', () => {
  const format = (at: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Kigali', ...options }).format(new Date(at));

  it('never says 02:00 when only a day was agreed', () => {
    const day = bookedDay(format, '2027-01-10T00:00:00.000Z');
    expect(day?.timed).toBe(false);
    expect(day?.text).not.toMatch(/\d:\d\d/);
    expect(bookedDay(format, '2027-01-10T00:00:00.000Z', { preferredDate: '2027-01-10T00:00:00.000Z', preferredTime: '09:00' })?.text).toMatch(/09:00/);
    // Another day than the client asked: the asked hour does not count any more.
    expect(bookedDay(format, '2027-01-11T00:00:00.000Z', { preferredDate: '2027-01-10T00:00:00.000Z', preferredTime: '09:00' })?.timed).toBe(false);
    expect(bookedDay(format, '2027-01-10T08:00:00.000Z')?.text).toMatch(/10:00/);
  });

  it('asks for stars only when they are missing', () => {
    const job = (booking: object) => ({ booking: { status: 'COMPLETED', completedAt: new Date().toISOString(), review: null, ...booking } }) as unknown as ClientJob;
    expect(needsStars(job({}))).toBe(true);
    expect(needsStars(job({ review: { id: 'r1' } }))).toBe(false);
    expect(needsStars(job({ review: undefined }))).toBe(false);
    expect(needsStars(job({ status: 'CONFIRMED' }))).toBe(false);
    expect(needsStars(job({ completedAt: '2020-01-01T00:00:00Z' }))).toBe(false);
  });
});

describe('setting up a provider page', () => {
  it('saves the place on the server, by its name', async () => {
    mockData.onboarding = { providerType: 'INDIVIDUAL', businessName: 'Aline Paint', hasActiveOffering: true, onboardingStep: 'PROFILE' };
    mockData.offerings = [{ id: 'o1', isActive: true, title: 'Interior painting', serviceId: 's1' }];
    mockApi.geocode = jest.fn().mockResolvedValue([kimironko]);
    mockApi.updateLocation = jest.fn().mockResolvedValue({});
    await open(Setup);
    // Only the place is missing, so that step is the one open.
    await type(/Write a place/, 'Kimironko');
    await press('Kimironko');
    await waitFor(() => expect(mockApi.updateLocation).toHaveBeenCalledWith(kimironko));
    expect(screen.queryByLabelText('Put my page online')).toBeNull();
  });

  it('puts the page online when all three steps are done', async () => {
    mockData.onboarding = { providerType: 'INDIVIDUAL', businessName: 'Aline Paint', hasActiveOffering: true, location: kimironko, onboardingStep: 'PROFILE' };
    mockData.offerings = [];
    mockApi.completeOnboarding = jest.fn().mockResolvedValue({ onboardingStep: 'COMPLETED' });
    await open(Setup);
    await press('Put my page online');
    await waitFor(() => expect(mockRouter.dismissTo).toHaveBeenCalledWith('/provider'));
  });

  it('asks a business for the person in charge before saving', async () => {
    mockData.onboarding = { providerType: null, businessName: '', onboardingStep: 'TYPE_SELECTION' };
    mockData.offerings = [];
    mockApi.updateOnboardingProfile = jest.fn();
    await open(Setup);
    await press('Registered business');
    await type('Name clients see', 'Paint Ltd');
    await press('Save and continue');
    expect(await screen.findByText('Please fill in: Name of the person in charge')).toBeTruthy();
    expect(mockApi.updateOnboardingProfile).not.toHaveBeenCalled();
  });
});

it('changes how far a provider goes, and adds another place without numbers', async () => {
  mockData.profile = { location: kimironko, serviceRadiusKm: 10, serviceAreas: [] };
  mockApi.updateProfile = jest.fn().mockResolvedValue({});
  mockApi.addServiceArea = jest.fn().mockResolvedValue({});
  mockApi.geocode = jest.fn().mockResolvedValue([{ label: 'Huye', city: 'Huye', latitude: -2.6, longitude: 29.74 }]);
  await open(WhereIWork);
  expect(screen.queryByText(/atitude/)).toBeNull();
  await press('20 km');
  await waitFor(() => expect(mockApi.updateProfile).toHaveBeenCalledWith({ serviceRadiusKm: 20 }));
  await press('Add another place');
  await type(/Write a place/, 'Huye');
  await press('Huye');
  await waitFor(() => expect(mockApi.addServiceArea).toHaveBeenCalledWith({ label: 'Huye', latitude: -2.6, longitude: 29.74, radiusKm: 10 }));
});

it("shows a provider the client's name, and a client the business", async () => {
  const chat = {
    id: 'c1',
    provider: { id: 'p1', businessName: 'Aline Paint' },
    participants: [
      { id: 'me', firstName: 'Aline', lastName: 'P' },
      { id: 'them', firstName: 'Eric', lastName: 'M' },
    ],
    messages: [],
  };
  mockData.conversations = [chat];
  const view = await open(Messages);
  expect((await screen.findAllByText(/Eric M/)).length).toBeGreaterThan(0);
  expect(screen.queryByText('Aline Paint')).toBeNull();
  await view.unmount();
  mockUser = { id: 'me', role: 'CLIENT' };
  await open(Messages);
  expect((await screen.findAllByText(/Aline Paint/)).length).toBeGreaterThan(0);
});

it('finds the person to report by name', async () => {
  mockApi.searchProviders = jest.fn().mockResolvedValue({ items: [{ id: 'p9', businessName: 'Bad Pipes' }] });
  mockApi.reportProvider = jest.fn().mockResolvedValue({});
  mockApi.myReports = jest.fn().mockResolvedValue([]);
  mockApi.myTrustReports = jest.fn().mockResolvedValue([]);
  await open(Reports);
  expect(screen.queryByText(/UUID/)).toBeNull();
  await type(/Write their name/, 'Bad');
  await press('Bad Pipes');
  await type(/Tell us what happened/, 'He asked for money and never came.');
  await press('Submit report');
  // No reason is chosen for them.
  expect(await screen.findByText('Choose what happened.')).toBeTruthy();
  expect(mockApi.reportProvider).not.toHaveBeenCalled();
  await press('Tries to steal money');
  await press('Submit report');
  await waitFor(() => expect(mockApi.reportProvider).toHaveBeenCalledWith('p9', expect.objectContaining({ category: 'SUSPECTED_SCAM' })));
});

it('shows initials when a photo does not load', async () => {
  await open(() => <Avatar uri="https://example.com/gone.jpg" name="Aline Paint" />);
  await fireEvent(screen.getByTestId('photo'), 'error', { nativeEvent: {} });
  expect(await screen.findByText('AP')).toBeTruthy();
});

it('finds the lowest price of a provider someone follows', () => {
  const provider = normalizeProvider({ id: 'p1', businessName: 'A', services: [{ basePrice: '9000', currency: 'RWF', service: { name: 'Painting' } }, { basePrice: '5000', currency: 'RWF', service: { name: 'Cleaning' } }] } as never);
  expect(provider).toMatchObject({ startingPrice: 5000, serviceNames: ['Painting', 'Cleaning'] });
  expect(normalizeProvider({ id: 'p1', businessName: 'A', startingPrice: null } as never).startingPrice).toBeNull();
});

it('reads a rating sent as text, and names services in the chosen language', () => {
  expect(normalizeProvider({ id: 'p1', businessName: 'A', rating: '4.5' } as never).rating).toBe(4.5);
  expect(serviceNameIn('fr', 'WEDDING DJ')).toBe('DJ de mariage');
  expect(serviceNameIn('en', 'Wedding DJ')).toBeUndefined();
  expect(serviceNameIn('rw', 'My own service')).toBeUndefined();
});
