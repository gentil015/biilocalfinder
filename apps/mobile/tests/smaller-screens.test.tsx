import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import type { ComponentType } from 'react';

const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn() };
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => mockParams }));
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock('@/src/hooks/useRoleGuard', () => ({ useRoleGuard: () => ({ ready: true }) }));
jest.mock('@/src/components/ui/Toast', () => ({ useToast: () => ({ showToast: jest.fn() }) }));

const mockData: Record<string, unknown> = {};
const mockHook = (name: string) => () => ({
  data: mockData[name], isSuccess: Boolean(mockData[name]), isPending: false, isError: false, isRefetching: false, refetch: jest.fn(),
});
jest.mock('@/src/hooks/queries', () => ({
  queryKeys: { availability: ['a'], verification: ['v'], subscriptionUsage: ['u'], workspaces: ['w'], bookings: () => ['b'] },
  useAvailability: () => mockHook('availability')(),
  useVerification: () => mockHook('verification')(),
  useOfferings: () => mockHook('offerings')(),
  useSubscriptionUsage: () => mockHook('usage')(),
  useAuthWorkspaces: () => mockHook('workspaces')(),
}));
const mockApi: Record<string, jest.Mock> = {};
// A function declaration, so it exists when the hoisted mocks below run.
function mockEndpoints() {
  return new Proxy({}, { get: (_, name: string) => (...args: unknown[]) => (mockApi[name] ?? jest.fn())(...args) });
}
jest.mock('@/src/services/api/endpoints/provider', () => ({ providerApi: mockEndpoints() }));
jest.mock('@/src/services/api/endpoints/parity-provider', () => ({ parityProviderApi: mockEndpoints() }));
jest.mock('@/src/services/api/endpoints/workspaces', () => ({ workspacesApi: mockEndpoints() }));
jest.mock('@/src/services/api/endpoints/files', () => ({ filesApi: mockEndpoints() }));
jest.mock('@/src/services/api/endpoints/requests', () => ({ requestsApi: mockEndpoints() }));
jest.mock('@/src/services/api/endpoints/parity-customer', () => ({
  ...jest.requireActual('@/src/services/api/endpoints/parity-customer'),
  parityCustomerApi: mockEndpoints(),
}));

import Insights from '@/app/(provider)/provider/insights';
import Portfolio from '@/app/(provider)/provider/portfolio';
import Availability from '@/app/availability';
import Problem from '@/app/disputes/[id]';
import NewProblem from '@/app/disputes/new';
import Problems from '@/app/disputes';
import Verification from '@/app/verification';
import Workspaces from '@/app/workspaces';
import { I18nProvider } from '@/src/i18n';
import { useAppStore } from '@/src/stores/app.store';
import { ThemeProvider } from '@/src/theme/ThemeProvider';
import { splitProblem } from '@/src/utils/dispute';

const open = (Component: ComponentType) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { gcTime: Infinity, retry: false }, mutations: { gcTime: Infinity } } })}
    >
      <ThemeProvider>
        <I18nProvider>
          <Component />
        </I18nProvider>
      </ThemeProvider>
    </QueryClientProvider>,
  );
const press = async (label: string | RegExp) => fireEvent.press(await screen.findByLabelText(label));
/** The box itself, not the words above it. */
const type = async (label: RegExp, text: string) => fireEvent.changeText(screen.getAllByLabelText(label).at(-1)!, text);
const picker = ImagePicker.launchImageLibraryAsync as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  for (const store of [mockData, mockApi]) for (const key of Object.keys(store)) delete store[key];
});

describe('working hours', () => {
  const monday = { dayOfWeek: 1, startTime: '09:00', endTime: '17:00', isActive: true };

  it('changes a time without typing and saves the week', async () => {
    mockData.availability = { status: 'AVAILABLE', raw: [monday], exceptions: [] };
    mockApi.setWeeklyAvailability = jest.fn().mockResolvedValue({});
    await open(Availability);
    await press('Monday, Opens 09:00');
    await press('08:00');
    await press('Save hours');
    await waitFor(() => expect(mockApi.setWeeklyAvailability).toHaveBeenCalledWith({ days: [{ ...monday, startTime: '08:00' }] }));
  });

  it('refuses closing before opening', async () => {
    mockData.availability = { status: 'AVAILABLE', raw: [monday], exceptions: [] };
    mockApi.setWeeklyAvailability = jest.fn();
    await open(Availability);
    await press('Monday, Closes 17:00');
    await press('07:00');
    await press('Save hours');
    expect(screen.getByText('Closing time must be after opening time.')).toBeTruthy();
    expect(mockApi.setWeeklyAvailability).not.toHaveBeenCalled();
  });

  it('reopens a day off with one tap', async () => {
    mockData.availability = { status: 'AVAILABLE', raw: [monday], exceptions: [{ id: 'e1', date: '2099-07-15T00:00:00Z', isAvailable: false }] };
    mockApi.deleteAvailabilityException = jest.fn().mockResolvedValue({});
    await open(Availability);
    await fireEvent.press(screen.getByRole('button', { name: /Jul/, selected: true }));
    await waitFor(() => expect(mockApi.deleteAvailabilityException).toHaveBeenCalledWith('e1'));
  });
});

describe('photos of my work', () => {
  const painting = {
    serviceId: 's1', name: 'Interior painting', category: 'Painting', style: 'BEFORE_AFTER', link: false,
    fields: [{ key: 'place', max: 1, options: ['house', 'office'] }, { key: 'new_question', max: 1, options: ['x'] }],
  };
  const catering = { serviceId: 's2', name: 'Buffet', category: 'Catering', style: 'MENU', link: false, fields: [] };
  const other = { style: 'PHOTOS', link: true, fields: [] };
  const photo = (name: string) => picker.mockResolvedValueOnce({ canceled: false, assets: [{ uri: `file://${name}.jpg`, type: 'image' }] });
  const setUp = (services: object[]) => {
    mockData.usage = { remainingPortfolioImageSlots: 3, remainingPortfolioVideoSlots: 0 };
    mockApi.portfolios = jest.fn().mockResolvedValue([]);
    mockApi.portfolioStyles = jest.fn().mockResolvedValue({ services, other });
    mockApi.createPortfolio = jest.fn().mockResolvedValue({ id: 'j1' });
    mockApi.updatePortfolio = jest.fn().mockResolvedValue({ id: 'j1' });
    mockApi.uploadImage = jest.fn(async (file: { uri: string }) => ({ url: file.uri, key: file.uri }));
    mockApi.addPortfolioImage = jest.fn(async (_: string, { url }: { url: string }) => ({ id: url }));
  };

  it('asks a painter for before and after, and goes on after a lost connection', async () => {
    setUp([painting]);
    await open(Portfolio);
    await press('Painting');
    await press('Show it to clients');
    expect(screen.getByText('Add at least one photo.')).toBeTruthy();

    photo('before');
    await press('Before');
    await screen.findByLabelText('Remove photo: Before');
    await press('Show it to clients');
    expect(screen.getByText(/Both photos are needed/)).toBeTruthy();
    expect(mockApi.createPortfolio).not.toHaveBeenCalled();

    photo('after');
    await press('After');
    await screen.findByLabelText('Remove photo: After');
    await press('House');
    mockApi.addPortfolioImage.mockImplementationOnce(async () => ({ id: 'i1' })).mockRejectedValueOnce(new TypeError('Network request failed'));
    await press('Show it to clients');
    await screen.findByText('The connection stopped. Press the button to continue.');
    await press('Show it to clients');

    await waitFor(() => expect(mockApi.addPortfolioImage).toHaveBeenCalledTimes(3));
    expect(mockApi.createPortfolio).toHaveBeenCalledTimes(1);
    expect(mockApi.createPortfolio).toHaveBeenCalledWith(expect.objectContaining({ title: 'Interior painting', serviceId: 's1', details: { place: ['house'] } }));
    expect(mockApi.uploadImage).toHaveBeenCalledTimes(2);
    const [[, before], , [, after]] = mockApi.addPortfolioImage.mock.calls;
    expect(before).toMatchObject({ url: 'file://before.jpg', beforeAfterRole: 'BEFORE' });
    expect(after).toMatchObject({ url: 'file://after.jpg', beforeAfterRole: 'AFTER', beforeAfterGroup: before.beforeAfterGroup });
  });

  it('asks a caterer for the name of each dish', async () => {
    setUp([painting, catering]);
    await open(Portfolio);
    await press('Catering');
    expect(screen.queryByLabelText('Before')).toBeNull();
    photo('dish');
    await press('Add photos');
    await screen.findByLabelText('Remove photo: Photo 1');
    await type(/Name of the dish/, 'Brochettes');
    await press('Show it to clients');
    await waitFor(() => expect(mockApi.addPortfolioImage).toHaveBeenCalledWith('j1', expect.objectContaining({ caption: 'Brochettes', mediaType: 'IMAGE' })));
  });
});

describe('problems with a job', () => {
  it('asks which job and what happened, then opens the problem', async () => {
    mockApi.myBookings = jest.fn().mockResolvedValue([{ id: 'b1', status: 'CONFIRMED', request: { title: 'Leaking tap' } }]);
    mockApi.createDispute = jest.fn().mockResolvedValue({ id: 'd1' });
    await open(NewProblem);
    await press('Send to BII LocalFinder');
    expect(screen.getByText('Choose the job first.')).toBeTruthy();
    await press('Leaking Tap');
    await press('Did not come');
    await type(/what happened/, 'Nobody came on Monday');
    await press('Send to BII LocalFinder');
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith({ pathname: '/disputes/[id]', params: { id: 'd1' } }));
    expect(mockApi.createDispute).toHaveBeenCalledWith({ bookingId: 'b1', category: 'NO_SHOW', reason: 'Nobody came on Monday' });
  });

  it('keeps the whole story when it is long', () => {
    const story = 'a'.repeat(500);
    const { reason, details } = splitProblem(story);
    expect(reason).toHaveLength(200);
    expect(details).toBe(story);
  });

  it('lists open problems first and stops messages once solved', async () => {
    const solved = { id: 'd1', category: 'NO_SHOW', reason: 'Old', status: 'RESOLVED', createdAt: '2026-01-02', resolution: 'Refunded', evidence: [], messages: [] };
    mockApi.myDisputes = jest.fn().mockResolvedValue([solved, { ...solved, id: 'd2', status: 'OPEN', category: 'OTHER' }]);
    const list = await open(Problems);
    await screen.findByText('Solved');
    expect(screen.getAllByText(/^(Being looked at|Solved)$/).map((node) => node.props.children)).toEqual(['Being looked at', 'Solved']);
    await list.unmount();
    mockParams = { id: 'd1' };
    mockApi.getDispute = jest.fn().mockResolvedValue(solved);
    await open(Problem);
    await screen.findByText('Refunded');
    expect(screen.queryByLabelText('Send')).toBeNull();
  });
});

describe('get verified', () => {
  it('sends the chosen photo for checking', async () => {
    mockData.verification = { status: 'UNVERIFIED', emailVerified: true, records: [] };
    mockData.offerings = [];
    mockApi.uploadVerificationDocument = jest.fn().mockResolvedValue({ storageKey: 'k1', originalName: 'id.jpg' });
    mockApi.submitVerification = jest.fn().mockResolvedValue({});
    picker.mockResolvedValue({ canceled: false, assets: [{ uri: 'file://id.jpg', mimeType: 'image/jpeg' }] });
    await open(Verification);
    expect(screen.queryByLabelText('Send for checking')).toBeNull();
    await press('Choose a photo');
    await press('Send for checking');
    await waitFor(() =>
      expect(mockApi.submitVerification).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'IDENTITY', documents: [{ storageKey: 'k1', documentType: 'NATIONAL_ID' }] }),
      ),
    );
  });

  it('shows why a document was refused', async () => {
    mockData.verification = { status: 'REJECTED', emailVerified: true, records: [{ id: 'r', type: 'IDENTITY', status: 'REJECTED', decisionNote: 'Photo is blurred' }] };
    await open(Verification);
    expect(screen.getByText('Photo is blurred')).toBeTruthy();
  });
});

describe('get more clients', () => {
  it('shows unfinished steps once and opens them', async () => {
    mockApi.insights = jest.fn().mockResolvedValue({
      profileStrength: { percent: 50, checklist: [{ id: 'PORTFOLIO', label: 'Add photos', checked: false }, { id: 'LOCATION', label: 'Set location', checked: true }] },
      recommendedActions: [{ action: 'ADD_PORTFOLIO', label: 'Add photos of work' }],
      opportunities: [],
    });
    await open(Insights);
    await press('Add 3 photos of your work');
    expect(mockRouter.push).toHaveBeenCalledWith('/provider/portfolio');
    expect(screen.getAllByText('Add 3 photos of your work')).toHaveLength(1);
    expect(screen.getByLabelText('Done (1)')).toBeTruthy();
  });
});

describe('team and businesses', () => {
  it('invites a person who can also manage', async () => {
    useAppStore.setState({ activeWorkspaceId: 'w1' });
    mockData.workspaces = [{ id: 'w1', name: 'Keza', type: 'TEAM', role: 'OWNER' }];
    mockApi.members = jest.fn().mockResolvedValue([]);
    mockApi.invitations = jest.fn().mockResolvedValue([]);
    mockApi.invite = jest.fn().mockResolvedValue({});
    await open(Workspaces);
    await type(/Invite by email/, 'sam@example.com');
    await fireEvent(screen.getByLabelText('Can also manage the team'), 'valueChange', true);
    await press('Send invitation');
    await waitFor(() => expect(mockApi.invite).toHaveBeenCalledWith('w1', { email: 'sam@example.com', role: 'MANAGER' }));
  });
});
