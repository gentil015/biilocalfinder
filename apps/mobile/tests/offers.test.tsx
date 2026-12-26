import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('@/src/hooks/useRoleGuard', () => ({ useRoleGuard: () => ({ ready: true }) }));
jest.mock('@/src/stores/auth.store', () => ({
  useAuthStore: Object.assign((pick: (state: unknown) => unknown) => pick({ user: null }), { getState: () => ({}) }),
}));
let mockNotify: ((item: { type: string }) => void) | undefined;
jest.mock('@/src/services/socket', () => ({
  connectSocket: async () => ({ on: (_: string, handler: typeof mockNotify) => { mockNotify = handler; }, off: jest.fn() }),
}));
const mockApi = { openOffers: jest.fn(), acceptQuote: jest.fn(), createRevision: jest.fn(), rejectRevision: jest.fn() };
jest.mock('@/src/services/api/endpoints/requests', () => ({
  requestsApi: {
    openOffers: () => mockApi.openOffers(),
    acceptQuote: (...args: unknown[]) => mockApi.acceptQuote(...args),
    createRevision: (...args: unknown[]) => mockApi.createRevision(...args),
    rejectRevision: (...args: unknown[]) => mockApi.rejectRevision(...args),
  },
}));
const mockChat = jest.fn();
const mockEarlier = jest.fn();
jest.mock('@/src/services/api/endpoints/parity-customer', () => ({
  parityCustomerApi: {
    customerAssistChatStream: (dto: unknown) => mockChat(dto),
    aiConversations: {
      list: async () => ({ conversations: [{ id: 'c1' }] }),
      get: () => mockEarlier(),
      deleteAll: async () => ({}),
    },
  },
}));

import Assistant from '@/app/assistant';
import { I18nProvider } from '@/src/i18n';
import { ThemeProvider } from '@/src/theme/ThemeProvider';

const offer = {
  id: 'q1', requestId: 'r1', requestTitle: 'Wedding photos', providerName: 'Moshe Studio', currency: 'RWF',
  estimatedDuration: '1 day', description: null, includedItems: ['Edited photos'], excludedItems: [], state: 'NEW',
  price: 200000, proposedDate: null, askedPrice: null, revisionId: null,
};

const open = async () => {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity, retry: false }, mutations: { gcTime: Infinity } } });
  const view = await render(
    <QueryClientProvider client={client}>
      <ThemeProvider>
        <I18nProvider>
          <Assistant />
        </I18nProvider>
      </ThemeProvider>
    </QueryClientProvider>,
  );
  return view;
};
const news = async (next: unknown[]) => {
  mockApi.openOffers.mockResolvedValue(next);
  await act(async () => mockNotify?.({ type: 'NEW_QUOTE' }));
};

beforeEach(() => {
  jest.clearAllMocks();
  mockApi.openOffers.mockResolvedValue([offer]);
  mockApi.acceptQuote.mockResolvedValue({ id: 'b1' });
  mockApi.createRevision.mockResolvedValue({});
  mockApi.rejectRevision.mockResolvedValue({});
  mockEarlier.mockResolvedValue({ messages: [{ role: 'user', content: 'Old question' }] });
});

describe('offers in the Help chat', () => {
  it('shows an arrived price without the AI, and books only on the tap', async () => {
    await open();
    expect(await screen.findByText('Moshe Studio can do it for RWF 200,000.')).toBeTruthy();
    expect(await screen.findByText('Old question')).toBeTruthy();
    expect(mockApi.acceptQuote).not.toHaveBeenCalled();
    mockApi.openOffers.mockResolvedValue([]);
    await fireEvent.press(screen.getByLabelText('Accept RWF 200,000'));
    expect(await screen.findByText('You accepted RWF 200,000 from Moshe Studio. Your booking is made.')).toBeTruthy();
    expect(mockApi.acceptQuote).toHaveBeenCalledWith('q1', undefined);
    await fireEvent.press(screen.getByLabelText('Open booking'));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/booking/[id]', params: { id: 'b1' } });
    expect(mockChat).not.toHaveBeenCalled();
  });

  it('asks only for a lower price, then accepts the changed one', async () => {
    await open();
    await fireEvent.press(await screen.findByLabelText('Ask for a lower price'));
    const box = screen.getAllByLabelText('Your price (RWF)').at(-1)!;
    await fireEvent.changeText(box, '250,000');
    await fireEvent.press(screen.getByLabelText('Send new price'));
    expect(screen.getByText('Write a price that is lower than this one.')).toBeTruthy();
    expect(mockApi.createRevision).not.toHaveBeenCalled();
    mockApi.openOffers.mockResolvedValue([{ ...offer, state: 'ASKED', askedPrice: 180000 }]);
    await fireEvent.changeText(box, '180,000');
    await fireEvent.press(screen.getByLabelText('Send new price'));
    expect(await screen.findByText(/You asked Moshe Studio for RWF 180,000/)).toBeTruthy();
    expect(mockApi.createRevision).toHaveBeenCalledWith('q1', 180000);
    expect(screen.queryByLabelText('Ask for a lower price')).toBeNull();

    await news([{ ...offer, state: 'CHANGED', price: 190000, revisionId: 'v1' }]);
    expect(await screen.findByText('Moshe Studio changed the price to RWF 190,000.')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Accept RWF 190,000'));
    await waitFor(() => expect(mockApi.acceptQuote).toHaveBeenCalledWith('q1', 'v1'));
  });

  it('says so when the offer can no longer be accepted', async () => {
    await open();
    const accept = await screen.findByLabelText('Accept RWF 200,000');
    mockApi.acceptQuote.mockRejectedValue(new Error('expired'));
    mockApi.openOffers.mockResolvedValue([]);
    await fireEvent.press(accept);
    expect(await screen.findByText('This offer is no longer open.')).toBeTruthy();
    expect(screen.queryByLabelText('Open booking')).toBeNull();
  });

  it('shows one card after an AI answer, and keeps cards out of what the AI reads', async () => {
    mockChat.mockResolvedValue({
      reply: 'You have one price.', role: 'CLIENT', language: 'en', questions: [], actions: [],
      suggestions: { services: [], providers: [] }, offerIds: ['q1', 'unknown'],
    });
    await open();
    await screen.findByLabelText('Accept RWF 200,000');
    await fireEvent(screen.getByRole('switch'), 'valueChange', true);
    await fireEvent.changeText(screen.getByLabelText(/Ask in/), 'Any price yet?');
    await fireEvent.press(screen.getByLabelText('Ask'));
    expect(await screen.findByText('You have one price.')).toBeTruthy();
    expect(screen.getAllByLabelText('Accept RWF 200,000')).toHaveLength(1);
    expect(mockChat.mock.calls[0][0].history).toEqual([{ role: 'user', text: 'Old question' }]);
  });
});
