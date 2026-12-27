import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import RequestScreen from '@/app/request/[id]';
import { toJobs } from '@/src/features/jobs/use-client-jobs';
import { I18nProvider } from '@/src/i18n';
import { ThemeProvider } from '@/src/theme/ThemeProvider';
import type { BookingItem, ServiceRequestItem } from '@/src/types/api';
import { jobGroup, jobState } from '@/src/utils/job-journey';

const mockAccept = jest.fn();
const mockStatus = jest.fn();
const mockReplace = jest.fn();
let mockQuotes: unknown[] = [];
const mockRequest = { id: 'r1', title: 'Leak repair', description: 'The sink leaks', status: 'QUOTED', isPublic: false, createdAt: '' };

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: mockReplace, back: jest.fn() }),
  useLocalSearchParams: () => ({ id: 'r1' }),
  useFocusEffect: jest.fn(),
}));
jest.mock('@/src/components/domain/AlertsCard', () => ({ AlertsCard: () => null }));
jest.mock('@/src/hooks/queries', () => ({
  queryKeys: { request: (id: string) => ['request', id], quotes: (id: string) => ['quotes', id], myRequests: ['requests'] },
  useRequest: () => ({ data: mockRequest, refetch: jest.fn() }),
  useQuotes: () => ({ data: mockQuotes, refetch: jest.fn() }),
}));
jest.mock('@/src/services/api/endpoints/requests', () => ({
  requestsApi: {
    acceptQuote: (...args: unknown[]) => mockAccept(...args),
    updateBookingStatus: (...args: unknown[]) => mockStatus(...args),
  },
}));
jest.mock('@/src/services/api/endpoints/messaging', () => ({ messagingApi: {} }));

const quote = (id: string, price: number, more = {}) => ({ id, price, currency: 'RWF', status: 'PENDING', providerId: `p-${id}`, provider: { id: `p-${id}`, businessName: `Shop ${id}` }, ...more });

describe('job state', () => {
  it('knows whose turn it is', () => {
    const at = (status: string, quotes: unknown[] = [], booking?: string) =>
      jobState({ status, quotes } as never, booking as never);
    expect(at('OPEN').stage).toBe('waiting');
    expect(at('QUOTED', [quote('a', 5000)])).toMatchObject({ stage: 'choose', yourTurn: true, prices: 1 });
    expect(at('NEGOTIATING', [quote('a', 5000, { revisions: [{ status: 'PENDING', proposedBy: 'CLIENT' }] })])).toMatchObject({ stage: 'asked', yourTurn: false });
    expect(at('QUOTED', [quote('a', 5000, { expiresAt: '2020-01-01' })]).stage).toBe('waiting');
    expect(at('BOOKED', [], 'ACCEPTED')).toMatchObject({ stage: 'agreed', yourTurn: true });
    expect(at('BOOKED', [], 'CONFIRMED')).toMatchObject({ stage: 'ready', yourTurn: false, finished: 3 });
    expect(jobGroup(at('BOOKED', [], 'COMPLETED'))).toBe('past');
    expect(at('CANCELLED').stage).toBe('closed');
  });

  it('shows a request and its booking as one job', () => {
    const groups = toJobs(
      [{ id: 'r1', status: 'BOOKED' }, { id: 'r2', status: 'OPEN' }] as ServiceRequestItem[],
      [{ id: 'b1', requestId: 'r1', status: 'CONFIRMED' }] as BookingItem[],
    );
    expect(groups.booked.map((job) => job.booking?.id)).toEqual(['b1']);
    expect(groups.waiting.map((job) => job.request.id)).toEqual(['r2']);
  });
});

describe('request page', () => {
  const show = () =>
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } } })}>
        <I18nProvider><ThemeProvider><RequestScreen /></ThemeProvider></I18nProvider>
      </QueryClientProvider>,
    );

  it('books only after a clear yes, then confirms once for the client', async () => {
    mockQuotes = [quote('a', 9000), quote('b', 7000)];
    mockAccept.mockResolvedValue({ id: 'b1' });
    mockStatus.mockRejectedValue(new Error('offline'));
    await show();
    expect(screen.getByText('2 prices to choose from')).toBeTruthy();
    expect(screen.getAllByText('Lowest price')).toHaveLength(1);

    // The lowest price is first.
    await fireEvent.press(screen.getAllByLabelText(/^Book for/)[0]);
    expect(mockAccept).not.toHaveBeenCalled();
    expect(screen.getByText('Book Shop B?')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Yes, book'));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith({ pathname: '/booking/[id]', params: { id: 'b1' } }));
    expect(mockAccept).toHaveBeenCalledWith('b', undefined);
    expect(mockStatus).toHaveBeenCalledWith('b1', 'CONFIRMED');
  });
});
