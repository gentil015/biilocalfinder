import { fireEvent, render, screen } from '@testing-library/react-native';
import { NotificationRow } from '@/src/components/domain/NotificationRow';
import { I18nProvider } from '@/src/i18n';
import { routeForNotification } from '@/src/navigation/notification-routes';
import { buttonSets, phoneChannels, pressedUrl } from '@/src/services/notifications/actions';
import { ThemeProvider } from '@/src/theme/ThemeProvider';

jest.mock('expo-image', () => ({ Image: () => null }));

const site = 'https://biilocalfinder.com';
const data = {
  url: `${site}/bookings/b1?n=1`,
  actions: [
    { id: 'booking', href: `${site}/bookings/b1?n=1` },
    { id: 'message', href: `${site}/messages/c1?n=1` },
  ],
};

describe('a pressed alert', () => {
  it('opens the page of the button, or of the message itself', () => {
    expect(routeForNotification({ data, url: pressedUrl('message', data) }, 'CLIENT')).toEqual({ pathname: '/messages/[id]', params: { id: 'c1' } });
    expect(routeForNotification({ data, url: pressedUrl('expo.modules.notifications.actions.DEFAULT', data) }, 'CLIENT')).toEqual({
      pathname: '/booking/[id]',
      params: { id: 'b1' },
    });
    expect(pressedUrl('message', {})).toBeNull();
  });

  it.each([
    ['/requests/new?providerId=p1&n=2', { pathname: '/request/new', params: { providerId: 'p1' } }],
    ['/requests/r1?n=2', { pathname: '/request/[id]', params: { id: 'r1' } }],
    ['/provider/requests/r1', { pathname: '/provider/request/[id]', params: { id: 'r1' } }],
    ['/provider/requests', '/provider/requests'],
    ['/provider/availability', '/availability'],
    ['/find', '/find'],
    ['/settings/notifications', '/notifications?tab=preferences'],
  ])('%s has a page in the app', (path, route) => {
    expect(routeForNotification({ url: site + path }, 'CLIENT')).toEqual(route);
  });
});

it('names every button set and channel in each language', () => {
  for (const locale of ['en', 'rw', 'fr', 'sw', 'es'] as const) {
    const names = buttonSets(locale).map((set) => set.name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) expect(name).toMatch(/^[a-z_]+$/);
    expect(buttonSets(locale).flatMap((set) => set.buttons).every((button) => button.label)).toBe(true);
    expect(phoneChannels(locale).map((channel) => channel.id)).toEqual(['jobs', 'messages', 'ideas', 'account']);
  }
});

it('shows a message with its buttons and opens the pressed one', async () => {
  const onOpen = jest.fn();
  await render(
    <ThemeProvider>
      <I18nProvider>
        <NotificationRow
          item={{
            id: '1',
            type: 'BOOKING_REMINDER',
            title: 'Booking reminder',
            body: 'Photography: 28/12, 14:00.',
            data: { avatarName: 'Moshe Studio' },
            actions: [{ id: 'message', label: 'Send message', href: `${site}/messages/c1` }],
            createdAt: '2026-12-27T10:00:00Z',
          }}
          onOpen={onOpen}
          onRemove={jest.fn()}
        />
      </I18nProvider>
    </ThemeProvider>,
  );
  fireEvent.press(await screen.findByText('Send message'));
  expect(onOpen).toHaveBeenCalledWith(`${site}/messages/c1`);
});
