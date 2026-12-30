import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RegularCard, RegularList } from '@/src/components/domain/RegularBooking';
import { I18nProvider } from '@/src/i18n';
import { regularApi } from '@/src/services/api/endpoints/regular';
import { ThemeProvider } from '@/src/theme/ThemeProvider';
import { firstVisit, visitTime } from '@/src/utils/first-visit';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('@/src/services/api/endpoints/regular', () => ({
  REGULAR_EVERY: ['WEEK', 'TWO_WEEKS', 'MONTH'],
  regularApi: { mine: jest.fn(), ask: jest.fn(() => Promise.resolve({ id: 'g' })), answer: jest.fn(() => Promise.resolve()), stop: jest.fn(() => Promise.resolve()) },
}));

const wrap = (page: React.ReactElement) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { gcTime: Infinity }, queries: { gcTime: Infinity, retry: false } } })}>
      <I18nProvider><ThemeProvider>{page}</ThemeProvider></I18nProvider>
    </QueryClientProvider>,
  );
const show = (booking: object) =>
  wrap(<RegularCard name="Eric" booking={{ id: 'b', status: 'COMPLETED', viewerRole: 'CLIENT', agreedPrice: 15000, currency: 'RWF', scheduledAt: '2026-12-28T07:00:00Z', ...booking } as any} />);
const regular = { id: 'g', every: 'WEEK', status: 'ACTIVE', nextAt: '2027-01-11T08:00:00Z', nextBookingId: 'v', price: '15000', currency: 'RWF' };

describe('regular bookings', () => {
  it('lets the client ask after a finished job, with the last day and hour filled in', async () => {
    await show({});
    await fireEvent.press(screen.getByText('Plan regular visits'));
    await fireEvent.press(screen.getByText('Every 2 weeks'));
    expect(screen.getByText(/15,000.*for each visit/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Ask Eric'));
    await waitFor(() => expect(regularApi.ask).toHaveBeenCalledWith({ bookingId: 'b', every: 'TWO_WEEKS', startAt: expect.stringMatching(/T07:00:00/) }));
  });

  it('shows nothing before the job is finished, or to the provider', async () => {
    const page = await show({ status: 'CONFIRMED' });
    expect(screen.queryByText('Plan regular visits')).toBeNull();
    await page.unmount();
    await show({ viewerRole: 'PROVIDER' });
    expect(screen.queryByText('Plan regular visits')).toBeNull();
  });

  it('lets the provider say yes, and the client only wait', async () => {
    const page = await show({ viewerRole: 'PROVIDER', regular: { ...regular, status: 'ASKED' } });
    await fireEvent.press(screen.getByText('Yes, I can'));
    await waitFor(() => expect(regularApi.answer).toHaveBeenCalledWith('g', true));
    await page.unmount();
    await show({ regular: { ...regular, status: 'ASKED' } });
    expect(screen.getByText('Waiting for Eric to say yes')).toBeTruthy();
    expect(screen.queryByText('Yes, I can')).toBeNull();
  });

  it('shows the next visit in Rwanda time and stops only after a second question', async () => {
    await show({ regular });
    expect(screen.getByText(/Monday.*11.*10:00/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Stop regular visits'));
    expect(regularApi.stop).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Yes, stop it'));
    await waitFor(() => expect(regularApi.stop).toHaveBeenCalledWith('g'));
  });

  it('lists only one side', async () => {
    const row = { id: '1', every: 'WEEK', status: 'ACTIVE', nextAt: regular.nextAt, side: 'CLIENT', with: 'Keza Clean', bookingId: 'v' };
    jest.mocked(regularApi.mine).mockResolvedValue([row, { ...row, id: '2', side: 'PROVIDER', with: 'Aline' }] as any);
    await wrap(<RegularList side="CLIENT" />);
    await fireEvent.press(await screen.findByText('Keza Clean · Every week'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/booking/[id]', params: { id: 'v' } });
    expect(screen.queryByText(/Aline/)).toBeNull();
  });

  it('starts from the same weekday and hour, from tomorrow on', () => {
    const now = Date.parse('2027-01-13T10:00:00Z'); // Wednesday
    expect(firstVisit('2027-01-04T07:30:00Z', now)).toEqual({ day: '2027-01-18', time: '09:30' });
    // Only a day was agreed; and no day at all.
    expect(firstVisit('2027-01-06T00:00:00Z', now)).toEqual({ day: '2027-01-20', time: '09:00' });
    expect(firstVisit(null, now)).toEqual({ day: '2027-01-20', time: '09:00' });
    expect(visitTime('2027-01-18', '09:30')).toBe('2027-01-18T07:30:00.000Z');
  });
});
