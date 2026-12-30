import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ChatScreen from '@/app/messages/[id]';
import { fromPixels, mergeMessages, messagePreview, toPixels } from '@/src/features/messaging/chat';
import { I18nProvider } from '@/src/i18n';
import { messagingApi } from '@/src/services/api/endpoints/messaging';
import { ApiError } from '@/src/services/api/errors';
import { useAuthStore } from '@/src/stores/auth.store';
import { ThemeProvider } from '@/src/theme/ThemeProvider';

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
    markRead: jest.fn(() => Promise.resolve({ success: true })),
  },
}));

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

  it('shows an old chat without a request, but nothing to write in', async () => {
    api.updates.mockResolvedValueOnce(updates([message('m1')], { reset: true }));
    await open(undefined, { serviceRequestId: null });
    expect(screen.getByText('Text m1')).toBeTruthy();
    expect(screen.getByText(/This is an old chat/)).toBeTruthy();
    expect(screen.getByLabelText('Ask for a price')).toBeTruthy();
    expect(screen.queryByLabelText('Type a message')).toBeNull();
    expect(screen.queryByPlaceholderText(/message/i)).toBeNull();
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
