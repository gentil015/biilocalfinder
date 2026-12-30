import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { OnTheWay } from '@/src/components/domain/OnTheWay';
import { I18nProvider } from '@/src/i18n';
import { requestsApi } from '@/src/services/api/endpoints/requests';
import { ThemeProvider } from '@/src/theme/ThemeProvider';
import { needsNow, travelDay } from '@/src/utils/now';

jest.mock('@/src/services/api/endpoints/requests', () => ({ requestsApi: { onTheWay: jest.fn(() => Promise.resolve()), arrived: jest.fn(() => Promise.resolve()) } }));

const show = (booking: object) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { gcTime: Infinity } } })}>
      <I18nProvider><ThemeProvider><OnTheWay name="Eric" booking={{ id: 'b', status: 'CONFIRMED', viewerRole: 'PROVIDER', ...booking } as any} /></ThemeProvider></I18nProvider>
    </QueryClientProvider>,
  );
const hours = (n: number) => new Date(Date.now() + n * 3_600_000).toISOString();

describe('On the way', () => {
  it('lets the provider tell the time, then that they arrived', async () => {
    const page = await show({});
    await fireEvent.press(screen.getByText('20 min'));
    await waitFor(() => expect(requestsApi.onTheWay).toHaveBeenCalledWith('b', 20));
    await page.unmount();
    await show({ onTheWayAt: hours(0), arriveBy: '2027-01-13T12:35:00Z' });
    expect(screen.getByText(/14:35/)).toBeTruthy();
    await fireEvent.press(screen.getByText('I have arrived'));
    await waitFor(() => expect(requestsApi.arrived).toHaveBeenCalledWith('b'));
  });

  it('tells the client who is coming, without buttons', async () => {
    await show({ viewerRole: 'CLIENT', onTheWayAt: hours(0), arriveBy: '2027-01-13T12:35:00Z' });
    expect(screen.getByText('Eric is on the way')).toBeTruthy();
    expect(screen.queryByText('I have arrived')).toBeNull();
  });

  it('shows nothing too early, or before the provider said it', async () => {
    const page = await show({ scheduledAt: hours(72) });
    expect(screen.queryByText('20 min')).toBeNull();
    await page.unmount();
    await show({ viewerRole: 'CLIENT' });
    expect(screen.queryByText(/way/)).toBeNull();
  });

  it('is "now" for one day only', () => {
    expect([needsNow({ urgent: true, createdAt: hours(-1) }), needsNow({ urgent: true, createdAt: hours(-25) }), needsNow({ createdAt: hours(-1) })]).toEqual([true, false, false]);
    expect([travelDay(null), travelDay(hours(5)), travelDay(hours(30))]).toEqual([true, true, false]);
  });
});
