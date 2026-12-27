import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ComponentType } from 'react';

const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn() };
let mockParams: Record<string, string> = {};
let mockStatus = 'authenticated';
const mockList = jest.fn();
const mockSaved = jest.fn();
const mockOne = jest.fn();
const mockSet = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => mockParams }));
jest.mock('@/src/components/ui/Toast', () => ({ useToast: () => ({ showToast: jest.fn() }) }));
jest.mock('@/src/stores/auth.store', () => ({ useAuthStore: (pick: (state: unknown) => unknown) => pick({ status: mockStatus }) }));
jest.mock('@/src/services/api/endpoints/ideas', () => ({
  ideasApi: {
    list: (...args: unknown[]) => mockList(...args),
    saved: () => mockSaved(),
    one: (id: string) => mockOne(id),
    setSaved: (...args: unknown[]) => mockSet(...args),
  },
}));

import IdeaScreen from '@/app/idea/[id]';
import Ideas from '@/app/ideas';
import { markSaved } from '@/src/features/ideas/use-ideas';
import { I18nProvider } from '@/src/i18n';
import { ThemeProvider } from '@/src/theme/ThemeProvider';

const idea = (id: string, title: string) => ({
  id, title, url: `https://files/${id}.jpg`, category: null, saved: false,
  provider: { id: 'p1', businessName: 'Ineza Photography', rating: 5, reviewCount: 3, verified: true, city: 'Kigali' },
});
const open = (Component: ComponentType) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { gcTime: Infinity, retry: false }, mutations: { gcTime: Infinity } } })}>
      <ThemeProvider><I18nProvider><Component /></I18nProvider></ThemeProvider>
    </QueryClientProvider>,
  );

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  mockStatus = 'authenticated';
  mockSet.mockResolvedValue({ saved: true });
  mockSaved.mockResolvedValue([]);
  mockList.mockImplementation(({ category }: { category?: string }) =>
    Promise.resolve({
      items: category ? [idea('2', 'Blue wall')] : [idea('1', 'Garden wedding'), idea('2', 'Blue wall')],
      total: category ? 1 : 2, page: 1, limit: 20,
      categories: [{ slug: 'photo', name: 'Photography', count: 1 }, { slug: 'paint', name: 'Painting', count: 1 }],
    }),
  );
});

describe('ideas', () => {
  it('shows photos, filters by trade and keeps one', async () => {
    await open(Ideas);
    expect(await screen.findByLabelText(/^Garden wedding/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Save: Garden wedding'));
    expect(await screen.findByLabelText('Remove from saved: Garden wedding')).toBeTruthy();
    expect(mockSet).toHaveBeenCalledWith('1', true);

    await fireEvent.press(screen.getByLabelText('Painting'));
    await waitFor(() => expect(screen.queryByLabelText(/^Garden wedding/)).toBeNull());
    expect(await screen.findByLabelText(/^Blue wall/)).toBeTruthy();
  });

  it('puts the heart back when saving fails', async () => {
    mockSet.mockRejectedValue(new Error('offline'));
    await open(Ideas);
    await fireEvent.press(await screen.findByLabelText('Save: Garden wedding'));
    await waitFor(() => expect(mockSet).toHaveBeenCalled());
    expect(await screen.findByLabelText('Save: Garden wedding')).toBeTruthy();
  });

  it('asks for the same work with the photo attached', async () => {
    mockParams = { id: '1' };
    mockOne.mockResolvedValue({ ...idea('1', 'Garden wedding'), serviceId: 's1', more: [idea('2', 'Blue wall')] });
    await open(IdeaScreen);
    await fireEvent.press(await screen.findByLabelText('I want this'));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: '/request/new',
      params: { providerId: 'p1', serviceId: 's1', description: 'I want something like this photo: Garden wedding.', photoUrl: 'https://files/1.jpg' },
    });
  });

  it('sends a guest to sign in and back to the photo', async () => {
    mockStatus = 'unauthenticated';
    mockParams = { id: '1' };
    mockOne.mockResolvedValue({ ...idea('1', 'Garden wedding'), more: [] });
    await open(IdeaScreen);
    await fireEvent.press(await screen.findByLabelText('I want this'));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/login', params: { redirect: '/idea/1' } });
  });

  it('marks a photo everywhere it is loaded', () => {
    const data = { pages: [{ items: [idea('1', 'a'), idea('2', 'b')] }], more: null };
    const next = markSaved(data, '2', true);
    expect(next.pages[0].items.map((item) => item.saved)).toEqual([false, true]);
    expect(data.pages[0].items[1].saved).toBe(false);
  });
});
