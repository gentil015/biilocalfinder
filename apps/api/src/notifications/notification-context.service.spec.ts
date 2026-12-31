import { NotificationContextService, readableTime } from './notification-context.service';
import { notificationLink } from './notification-links';
import { notificationActions } from './notification-actions';

const provider = { id: 'p1', userId: 'up', businessName: 'Moshe Studio', logoUrl: null, user: { avatarUrl: 'https://img/face.jpg' } };
const client = { userId: 'uc', user: { firstName: 'Aline', lastName: 'K', avatarUrl: null } };
const job = { title: 'Wedding', service: { name: 'Photography' }, client, conversations: [{ id: 'c1', providerId: 'p1' }] };

describe('NotificationContextService', () => {
  const build = (prisma: any) => new NotificationContextService(prisma);

  it('shows each side the other side of a booking', async () => {
    const booking = { provider, client, serviceRequest: job, review: null };
    const service = build({ booking: { findUnique: jest.fn().mockResolvedValue(booking) } });
    const data = { bookingId: 'b1', scheduledAt: '2026-12-28T12:00:00Z' };
    expect(await service.fill('BOOKING_REMINDER', 'uc', data)).toMatchObject({
      avatarName: 'Moshe Studio',
      avatarUrl: 'https://img/face.jpg',
      serviceName: 'Photography',
      chatId: 'c1',
      when: '28/12, 14:00',
    });
    expect(await service.fill('BOOKING_REMINDER', 'up', data)).toMatchObject({ avatarName: 'Aline' });
  });

  it('keeps what the sender wrote, and still sends when the details cannot be found', async () => {
    const request = { findUnique: jest.fn().mockResolvedValue(job) };
    expect(await build({ serviceRequest: request }).fill('NEW_SERVICE_REQUEST', 'up', { requestId: 'r', serviceName: 'Video' })).toMatchObject({
      clientName: 'Aline',
      serviceName: 'Video',
    });
    request.findUnique.mockRejectedValue(new Error('down'));
    expect(await build({ serviceRequest: request }).fill('NEW_SERVICE_REQUEST', 'up', { requestId: 'r' })).toEqual({ requestId: 'r' });
  });

  it('writes only the day when no hour was agreed', () => {
    expect(readableTime('2027-01-10T00:00:00Z', 'Africa/Kigali')).toBe('10/01');
    expect(readableTime('2027-01-10T00:00:00Z', 'America/New_York')).toBe('10/01');
  });

  it('survives a wrong time zone', () => {
    expect(readableTime('2026-12-28T12:00:00Z', 'Nowhere/Here')).toBe('28/12, 14:00');
    expect(readableTime('soon')).toBeUndefined();
  });
});

describe('where a message leads', () => {
  it('opens the form to rate on the booking', () => {
    expect(notificationLink('REVIEW_REQUEST', { bookingId: 'b1', providerId: 'p1' }).href).toMatch(/\/bookings\/b1$/);
  });

  it('follows the page an admin chose, but never another website', () => {
    expect(notificationLink('SYSTEM_ANNOUNCEMENT', { link: '/search?q=photo' }).href).toMatch(/\/search\?q=photo$/);
    for (const link of ['//evil.example', '/\\evil.example', 'https://evil.example', 'javascript:alert(1)'])
      expect(notificationLink('SYSTEM_ANNOUNCEMENT', { link }).href).toMatch(/\/notifications$/);
  });

  it('offers a chat only when there is one', () => {
    const labels = (data: any) => notificationActions('NEW_QUOTE', data, 'CLIENT', 'rw').map((action) => action.label);
    expect(labels({ requestId: 'r', chatId: 'c' })).toEqual(['Reba igiciro', 'Andika ubutumwa']);
    expect(labels({ requestId: 'r' })).toEqual(['Reba igiciro']);
  });
});
