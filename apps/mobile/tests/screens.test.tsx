import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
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
  queryKeys: { myRequests: ['mine'], incomingRequests: ['incoming'] },
  ...Object.fromEntries(
    ['useCategories', 'useMyRequests', 'useProviderSearch', 'useIncomingRequests', 'useConversations', 'useBookings', 'useOfferings', 'useProviderProfile', 'useServices', 'useProvider'].map(
      (name) => [name, () => mockQuery(mockData[name])],
    ),
  ),
}));
const mockCreate = jest.fn();
jest.mock('@/src/services/api/endpoints/requests', () => ({
  requestsApi: { create: (dto: unknown) => mockCreate(dto), decline: jest.fn() },
}));

import CustomerHome from '@/app/(customer)/(tabs)/home';
import ProviderHome from '@/app/(provider)/provider/(tabs)/index';
import ProviderRequests from '@/app/(provider)/provider/(tabs)/requests';
import NewRequest from '@/app/request/new';
import { I18nProvider } from '@/src/i18n';
import { ThemeProvider } from '@/src/theme/ThemeProvider';

const open = (Component: ComponentType) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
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
  for (const key of Object.keys(mockData)) delete mockData[key];
});

describe('client home', () => {
  it('sends a few words to search and a sentence to Find for me', async () => {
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
  it('says what is missing, then sends the four answers', async () => {
    mockData.useServices = [{ id: 's1', name: 'Leak repair' }];
    mockCreate.mockResolvedValue({ id: 'r9' });
    await open(NewRequest);
    await fireEvent.press(screen.getByLabelText('Send request'));
    expect(screen.getAllByRole('alert')).toHaveLength(4);
    expect(mockCreate).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByLabelText('Leak repair'));
    await fireEvent.changeText(screen.getByLabelText(/kitchen tap/), 'The sink leaks');
    await fireEvent.changeText(screen.getByLabelText(/Remera/), 'Remera, Kigali');
    await fireEvent.press(screen.getByLabelText('Tomorrow'));
    await fireEvent.press(screen.getByLabelText('Send request'));
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith({ pathname: '/request/[id]', params: { id: 'r9' } }));
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({ serviceId: 's1', title: 'Leak repair', description: 'The sink leaks', locationNote: 'Remera, Kigali', isPublic: true }),
    );
  });
});
