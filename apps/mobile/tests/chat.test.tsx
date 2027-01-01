import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ChatScreen from '@/app/messages/[id]';
import { connectSocket, getSocket } from '@/src/services/socket';
import { fromPixels, mergeMessages, messagePreview, toPixels } from '@/src/features/messaging/chat';
import { I18nProvider } from '@/src/i18n';
import { messagingApi } from '@/src/services/api/endpoints/messaging';
import { requestsApi } from '@/src/services/api/endpoints/requests';
import { ApiError } from '@/src/services/api/errors';
import { useAuthStore } from '@/src/stores/auth.store';
import { ThemeProvider } from '@/src/theme/ThemeProvider';
import { isoDate } from '@/src/utils/format';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({ id: 'conv-1' }),
  useFocusEffect: jest.fn(),
}));
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('expo-image-picker', () => ({}));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(() => Promise.resolve(true)) }));
jest.mock('expo-audio', () => ({
  useAudioPlayer: () => ({ play: jest.fn(), pause: jest.fn(), seekTo: jest.fn() }),
  useAudioPlayerStatus: () => ({ playing: false, duration: 0, currentTime: 0 }),
}));
jest.mock('expo-location', () => ({
  Accuracy: { High: 4 },
  requestForegroundPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true })),
  getCurrentPositionAsync: jest.fn(() =>
    Promise.resolve({ coords: { latitude: -1.95361234, longitude: 30.09271234, accuracy: 12 } }),
  ),
}));
jest.mock('@/src/services/socket', () => ({
  connectSocket: jest.fn(() => Promise.resolve(null)),
  getSocket: jest.fn(() => null),
}));
jest.mock('@/src/services/api/endpoints/messaging', () => ({
  messagingApi: {
    conversation: jest.fn(),
    updates: jest.fn(),
    sendMessage: jest.fn(),
    deleteMessage: jest.fn(),
    answerHire: jest.fn(() => Promise.resolve({ ok: true })),
    confirmHire: jest.fn(() => Promise.resolve({ bookingId: 'b1' })),
    markRead: jest.fn(() => Promise.resolve({ success: true })),
  },
}));

jest.mock('@/src/services/api/endpoints/requests', () => ({
  requestsApi: { negotiation: jest.fn(), createQuote: jest.fn(), acceptQuote: jest.fn(), updateBookingStatus: jest.fn() },
}));

const requests = requestsApi as jest.Mocked<typeof requestsApi>;
const api = messagingApi as jest.Mocked<typeof messagingApi>;
const message = (id: string, over = {}) => ({
  id,
  conversationId: 'conv-1',
  senderId: 'provider-user',
  kind: 'TEXT',
  body: `Text ${id}`,
  createdAt: `2026-12-24T08:00:0${id.slice(-1)}.000Z`,
  updatedAt: `2026-12-24T08:00:0${id.slice(-1)}.000Z`,
  attachments: [],
  ...over,
});
const updates = (messages: any[] = [], over = {}) => ({
  cursor: '2026-12-24T08:00:00.000Z',
  reset: false,
  partnerLastReadAt: null,
  messages,
  ...over,
});
const tick = () => act(async () => void (await jest.advanceTimersByTimeAsync(4_100)));

async function open(contactPhone?: string, over = {}) {
  api.conversation.mockResolvedValue({
    id: 'conv-1',
    createdAt: '',
    updatedAt: '',
    contactPhone,
    participants: [{ id: 'me' }, { id: 'provider-user', firstName: 'Eric' }],
    provider: { id: 'p1', businessName: 'Impera Plumbing' },
    serviceRequestId: 'r1',
    ...over,
  });
  await render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })}>
      <ThemeProvider>
        <I18nProvider>
          <ChatScreen />
        </I18nProvider>
      </ThemeProvider>
    </QueryClientProvider>,
  );
  await act(async () => void (await jest.advanceTimersByTimeAsync(50)));
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  api.updates.mockResolvedValue(updates());
  requests.negotiation.mockRejectedValue(new ApiError(404, 'none'));
  useAuthStore.setState({ user: { id: 'me', role: 'CLIENT' } as any });
});
afterEach(() => {

  jest.useRealTimers();
});

describe('phone chat', () => {
  it('shows messages that only the catch-up request delivered', async () => {
    api.updates.mockResolvedValueOnce(updates([message('m1')], { reset: true }));
    await open();
    expect(screen.getByText('Text m1')).toBeTruthy();
    api.updates.mockResolvedValue(updates([message('m2')]));
    await tick();
    expect(screen.getByText('Text m2')).toBeTruthy();
    expect(screen.getAllByText('Text m1')).toHaveLength(1);
    expect(api.markRead).toHaveBeenCalledTimes(2);
  });

  describe('with a live connection', () => {
    const handlers = new Map<string, Set<(payload: any) => void>>();
    const socket = {
      connected: true,
      emit: jest.fn(),
      on: (event: string, run: any) => void handlers.set(event, (handlers.get(event) ?? new Set()).add(run)),
      off: (event: string, run: any) => void handlers.get(event)?.delete(run),
    };
    const live = (event: string, payload?: any) => act(async () => void handlers.get(event)?.forEach((run) => run(payload)));
    const wait = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
    const calls = () => api.updates.mock.calls.length;

    beforeEach(() => {
      handlers.clear();
      socket.connected = true;
      (connectSocket as jest.Mock).mockResolvedValue(socket);
      (getSocket as jest.Mock).mockReturnValue(socket);
    });
    afterEach(() => {
      (connectSocket as jest.Mock).mockResolvedValue(null);
      (getSocket as jest.Mock).mockReturnValue(null);
    });

    it('asks 3 times a minute instead of 15, and shows live messages at once', async () => {
      await open();
      const before = calls();
      await wait(60_000);
      expect(calls() - before).toBeLessThanOrEqual(3);
      expect(calls() - before).toBeGreaterThanOrEqual(2);
      await live('message:new', message('m1'));
      expect(screen.getByText('Text m1')).toBeTruthy();
    });

    it('asks at once when the connection drops, and then every 4 seconds', async () => {
      await open();
      const before = calls();
      socket.connected = false;
      await live('disconnect', 'transport close');
      expect(calls()).toBe(before + 1);
      await wait(20_000);
      expect(calls() - before).toBeGreaterThanOrEqual(5);
    });

    it('asks nothing when somebody logs out', async () => {
      await open();
      const before = calls();
      await live('disconnect', 'io client disconnect');
      expect(calls()).toBe(before);
    });

    it('stops trusting a connection that missed a message', async () => {
      await open();
      await wait(20_100);
      api.updates.mockResolvedValueOnce(updates([message('m2')]));
      await wait(20_000);
      expect(screen.getByText('Text m2')).toBeTruthy();
      await wait(8_000);
      const before = calls();
      await wait(20_000);
      expect(calls() - before).toBeGreaterThanOrEqual(5);
    });

    it('keeps sending an unsent message every 4 seconds', async () => {
      await open();
      api.sendMessage.mockRejectedValueOnce(new ApiError(0, 'offline')).mockResolvedValueOnce(message('m3', { senderId: 'me' }) as any);
      await fireEvent.changeText(screen.getByLabelText('Write a message…'), 'Hello');
      await act(async () => void (await fireEvent.press(screen.getByLabelText('Send message'))));
      expect(api.sendMessage).toHaveBeenCalledTimes(1);
      await tick();
      expect(api.sendMessage).toHaveBeenCalledTimes(2);
    });
  });

  it('shows an old chat without a request, but nothing to write in', async () => {
    api.updates.mockResolvedValueOnce(updates([message('m1')], { reset: true }));
    await open(undefined, { serviceRequestId: null });
    expect(screen.getByText('Text m1')).toBeTruthy();
    expect(screen.getByText(/This is an old chat/)).toBeTruthy();
    expect(screen.getByLabelText('Ask for a price')).toBeTruthy();
    expect(screen.queryByLabelText('Type a message')).toBeNull();
    expect(screen.queryByPlaceholderText(/message/i)).toBeNull();
  });

  it('says why to book here, until there is a booking', async () => {
    const note = /^Book here to get a written price, dispute support/;
    await open(undefined, { serviceRequest: { id: 'r1', title: 'Leak', status: 'OPEN' } });
    expect(screen.getByText(note)).toBeTruthy();
    await screen.unmount();
    await open(undefined, { serviceRequest: { id: 'r1', title: 'Leak', status: 'BOOKED' } });
    expect(screen.queryByText(note)).toBeNull();
  });

  it('asks the client once if they hired this provider, with price and day', async () => {
    await open(undefined, { hire: { step: 'ASK' } });
    expect(screen.getByText('Did you hire Impera Plumbing?')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Yes, it is done'));
    await fireEvent.press(screen.getByLabelText('Send'));
    expect(screen.getByText('Write the price and choose the day.')).toBeTruthy();
    expect(api.answerHire).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getAllByLabelText(/What did you pay/)[0], '20000');
    await fireEvent.press(screen.getByLabelText('Pick a day'));
    const today = new Date();
    await fireEvent.press(screen.getByLabelText(new Intl.DateTimeFormat('en', { dateStyle: 'full' }).format(today)));
    await fireEvent.press(screen.getByLabelText('Send'));
    await act(async () => void (await jest.advanceTimersByTimeAsync(50)));
    expect(api.answerHire).toHaveBeenCalledWith('conv-1', { hired: true, price: 20000, doneOn: isoDate(today) });
  });

  it('lets the provider confirm the price and day of the client', async () => {
    useAuthStore.setState({ user: { id: 'me', role: 'PROVIDER' } as any });
    await open(undefined, { hire: { step: 'CONFIRM', price: '20000', currency: 'RWF', doneOn: '2026-12-20T00:00:00.000Z' } });
    expect(screen.getByText('Did you work for Eric?')).toBeTruthy();
    expect(screen.getByText(/20,000.*Dec 20, 2026|20,000.*20 Dec 2026/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Yes, this is right'));
    await act(async () => void (await jest.advanceTimersByTimeAsync(50)));
    expect(api.confirmHire).toHaveBeenCalledWith('conv-1', true);
  });

  it('keeps an offline message and sends it once, with the same id, when back', async () => {
    api.sendMessage.mockRejectedValueOnce(new ApiError(0, 'offline'));
    await open();
    await fireEvent.changeText(screen.getByLabelText('Write a message…'), 'I am at the gate');
    await act(async () => void (await fireEvent.press(screen.getByLabelText('Send message'))));
    expect(screen.getByText('Waiting for internet')).toBeTruthy();

    api.sendMessage.mockImplementationOnce((_id, body, _files, extras) =>
      Promise.resolve(message('m3', { senderId: 'me', body, clientMessageId: extras?.clientMessageId })),
    );
    await tick();
    expect(screen.queryByText('Waiting for internet')).toBeNull();
    expect(screen.getAllByText('I am at the gate')).toHaveLength(1);
    const ids = api.sendMessage.mock.calls.map((call) => call[3]?.clientMessageId);
    expect(ids).toHaveLength(2);
    expect(ids[0]).toBe(ids[1]);
    expect(ids[0]).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
  });

  it('says why a refused message was not sent and lets it be removed', async () => {
    api.sendMessage.mockRejectedValue(new ApiError(400, 'Not allowed here'));
    await open();
    await fireEvent.changeText(screen.getByLabelText('Write a message…'), 'Hello');
    await act(async () => void (await fireEvent.press(screen.getByLabelText('Send message'))));
    expect(screen.getByText('Not allowed here')).toBeTruthy();
    await tick();
    expect(api.sendMessage).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByText('Delete'));
    expect(screen.queryByText('Not allowed here')).toBeNull();
  });

  it('shares a location only after it has been shown', async () => {
    api.sendMessage.mockResolvedValue(message('m4', { senderId: 'me' }) as any);
    await open();
    await fireEvent.press(screen.getByLabelText('Send a photo, a location or more'));
    await fireEvent.press(screen.getByLabelText('Location'));
    await act(async () => void (await fireEvent.press(screen.getByLabelText('Where I am now'))));
    expect(api.sendMessage).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByPlaceholderText('Example: blue gate next to the school'), 'Blue gate');
    await act(async () => void (await fireEvent.press(screen.getByText('Send this location'))));
    expect(api.sendMessage.mock.calls[0][3]?.location).toEqual({
      latitude: -1.953612,
      longitude: 30.092712,
      label: 'Blue gate',
    });
  });

  it('hides deleted text and offers a call only when a number is shared', async () => {
    api.updates.mockResolvedValue(updates([message('m5', { body: null, deletedAt: 'x' })], { reset: true }));
    await open();
    expect(screen.getByText('Message deleted')).toBeTruthy();
    expect(screen.queryByLabelText(/^Call/)).toBeNull();
    await screen.unmount();
    await open('+250 788 000 000');
    await waitFor(() => expect(screen.getByLabelText('Call Impera Plumbing')).toBeTruthy());
  });
});

describe('booking inside the chat', () => {
  const REQUEST = '82b47a19-2db0-4898-b02b-d329dfca4d37';
  const price = { id: 'q1', price: 45000, currency: 'RWF', status: 'PENDING', proposedDate: '2027-02-10T00:00:00.000Z', place: 'Kimironko, blue gate', revisions: [] };
  const deal = (over = {}) => ({
    viewerRole: 'CLIENT', quotes: [price], booking: null, agreement: null,
    request: { id: REQUEST, title: 'Fix a pipe', status: 'QUOTED', preferredDate: '2099-02-10T00:00:00.000Z', locationNote: 'Kimironko' }, ...over,
  }) as any;
  const card = (id: string, kind: string, over = {}) => message(id, { kind, body: null, quote: price, ...over });

  it('shows the provider a price form that already knows the day and place', async () => {
    useAuthStore.setState({ user: { id: 'me', role: 'PROVIDER' } as any });
    requests.negotiation.mockResolvedValue(deal({ viewerRole: 'PROVIDER', quotes: [] }));
    requests.createQuote.mockResolvedValue({} as any);
    await open();
    await fireEvent.press(screen.getByLabelText('Send quote'));
    await fireEvent.changeText(screen.getAllByLabelText(/^Your price/).pop()!, '45000');
    requests.negotiation.mockResolvedValue(deal({ viewerRole: 'PROVIDER' }));
    await act(async () => {
      await fireEvent.press(screen.getByLabelText('Send offer'));
      await jest.advanceTimersByTimeAsync(100);
    });
    expect(requests.createQuote).toHaveBeenCalledWith(
      expect.objectContaining({ requestId: REQUEST, price: 45000, proposedDate: '2099-02-10', place: 'Kimironko' }),
    );
    // One price at a time: the button goes away while this one waits.
    expect(screen.queryByLabelText('Send quote')).toBeNull();
  });

  it('lets the client accept the price with its day and place', async () => {
    requests.negotiation.mockResolvedValue(deal());
    requests.acceptQuote.mockResolvedValue({} as any);
    api.updates.mockResolvedValueOnce(updates([card('m1', 'PRICE_OFFER')], { reset: true }));
    await open();
    expect(screen.getByText('Waiting for an answer')).toBeTruthy();
    expect(screen.getByText('Kimironko, blue gate')).toBeTruthy();
    expect(screen.queryByLabelText('Send quote')).toBeNull();
    await act(async () => void (await fireEvent.press(screen.getByLabelText('Accept price'))));
    expect(requests.acceptQuote).toHaveBeenCalledWith('q1', undefined);
  });

  it('shows the booking as it is now, on the newest card only', async () => {
    const agreement = { id: 'a1', finalPrice: 45000, currency: 'RWF' };
    requests.negotiation.mockResolvedValue(
      deal({ quotes: [{ ...price, status: 'ACCEPTED' }], agreement, booking: { id: 'b1', status: 'IN_PROGRESS', scheduledAt: '2027-02-12T00:00:00.000Z' } }),
    );
    api.updates.mockResolvedValueOnce(
      updates([card('m1', 'PRICE_OFFER'), card('m2', 'PRICE_AGREEMENT', { agreement }), card('m3', 'BOOKING_CONFIRMED', { agreement })], { reset: true }),
    );
    await open();
    expect(screen.getByText('Accepted')).toBeTruthy();
    expect(screen.queryByLabelText('Accept price')).toBeNull();
    expect(screen.queryByLabelText('Confirm booking')).toBeNull();
    expect(screen.getAllByLabelText('Open booking')).toHaveLength(1);
    expect(screen.getByText(/progress/i)).toBeTruthy();
    // The provider finishes the job: no new message, only a changed card.
    requests.negotiation.mockResolvedValue(deal({ agreement, booking: { id: 'b1', status: 'COMPLETED' } }));
    api.updates.mockResolvedValue(updates([card('m3', 'BOOKING_CONFIRMED', { agreement, updatedAt: '2026-12-24T10:00:00.000Z' })]));
    await tick();
    expect(screen.getByText(/completed/i)).toBeTruthy();
    const asked = requests.negotiation.mock.calls.length;
    await tick();
    expect(requests.negotiation.mock.calls.length).toBe(asked);
  });
});

describe('chat helpers', () => {
  it('keeps the newest version of a message whatever order it arrives in', () => {
    const newer = message('m1', { body: 'edited', updatedAt: '2026-12-24T09:00:00.000Z' });
    expect(mergeMessages([newer] as any, [message('m1')] as any)[0].body).toBe('edited');
    expect(mergeMessages([message('m2')] as any, [newer] as any).map((m) => m.id)).toEqual(['m1', 'm2']);
  });

  it('never shows a map link as the preview of a location', () => {
    const text = messagePreview(message('m1', { latitude: -1.9, locationLabel: 'Blue gate' }) as any, (key) => key);
    expect(text).toBe('📍 Blue gate');
  });

  it('turns a place into map pixels and back', () => {
    const back = fromPixels(toPixels({ latitude: -1.9536, longitude: 30.0927 }, 16), 16);
    expect(back.latitude).toBeCloseTo(-1.9536, 6);
    expect(back.longitude).toBeCloseTo(30.0927, 6);
  });
});
