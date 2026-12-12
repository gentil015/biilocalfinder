import { NotificationType, UserRole } from '@prisma/client';
import { notificationLink } from './notification-links';

describe('notificationLink', () => {
  const originalWebUrl = process.env.WEB_URL;

  afterEach(() => {
    process.env.WEB_URL = originalWebUrl;
  });

  it('links every booking-lifecycle type to its booking detail page', () => {
    process.env.WEB_URL = 'https://app.bii.example';
    const types = ['BOOKING_CREATED', 'BOOKING_UPDATED', 'BOOKING_COMPLETED', 'BOOKING_REMINDER'] as const;

    for (const type of types) {
      const link = notificationLink(type, { bookingId: 'b-123' });
      expect(link).toEqual({ href: 'https://app.bii.example/bookings/b-123', label: 'View booking' });
    }
  });

  it('replaces localhost URLs with the production domain', () => {
    process.env.WEB_URL = 'http://localhost:3000/';
    expect(notificationLink('BOOKING_UPDATED', { bookingId: 'b1' })?.href).toBe(
      'https://biilocalfinder.com/bookings/b1',
    );
  });

  it('uses a safe notification fallback when the bookingId is missing', () => {
    expect(notificationLink('BOOKING_UPDATED', {})?.href).toBe('https://biilocalfinder.com/notifications');
    expect(notificationLink('BOOKING_UPDATED', undefined)?.href).toBe('https://biilocalfinder.com/notifications');
  });

  it('links a matching public request to the provider request page', () => {
    process.env.WEB_URL = 'https://app.bii.example/';
    expect(notificationLink('NEW_SERVICE_REQUEST', { requestId: 'r-1' })).toEqual({
      href: 'https://app.bii.example/provider/requests/r-1',
      label: 'View request',
    });
  });

  it('links a submitted request confirmation to the customer request page', () => {
    process.env.WEB_URL = 'https://app.bii.example';
    expect(notificationLink('SERVICE_REQUEST_SUBMITTED', { requestId: 'r-3' }, UserRole.CLIENT)).toEqual({
      href: 'https://app.bii.example/requests/r-3',
      label: 'View request',
    });
  });

  it('links discovery and provider performance campaigns to useful destinations', () => {
    process.env.WEB_URL = 'https://app.bii.example';
    expect(notificationLink('SERVICE_DISCOVERY_SUMMARY', {})).toEqual({ href: 'https://app.bii.example/search', label: 'Explore services' });
    expect(notificationLink('ENGAGEMENT_REENGAGEMENT', {})).toEqual({ href: 'https://app.bii.example/search', label: 'Explore services' });
    expect(notificationLink('PROVIDER_PERFORMANCE_SUMMARY', {})).toEqual({ href: 'https://app.bii.example/provider/analytics', label: 'View performance' });
  });

  it('routes QUOTE_UPDATED by role', () => {
    process.env.WEB_URL = 'https://app.bii.example';
    expect(notificationLink('QUOTE_UPDATED', { requestId: 'r-1' }, UserRole.PROVIDER)?.href).toBe(
      'https://app.bii.example/provider/requests/r-1',
    );
    expect(notificationLink('QUOTE_UPDATED', { requestId: 'r-1' }, UserRole.CLIENT)?.href).toBe(
      'https://app.bii.example/requests/r-1',
    );
  });

  it('routes NEW_SERVICE_REQUEST by role', () => {
    process.env.WEB_URL = 'https://app.bii.example';
    expect(notificationLink('NEW_SERVICE_REQUEST', { requestId: 'r-2' }, UserRole.PROVIDER)?.href).toBe(
      'https://app.bii.example/provider/requests/r-2',
    );
    expect(notificationLink('NEW_SERVICE_REQUEST', { requestId: 'r-2' }, UserRole.CLIENT)?.href).toBe(
      'https://app.bii.example/requests/r-2',
    );
  });

  it('links a message notification to its conversation', () => {
    process.env.WEB_URL = 'https://app.bii.example/';
    expect(notificationLink('NEW_MESSAGE', { conversationId: 'c-1' })).toEqual({
      href: 'https://app.bii.example/messages/c-1',
      label: 'View message',
    });
  });

  it('uses safe fallbacks for types with no deep link', () => {
    expect(notificationLink('NEW_MESSAGE', { bookingId: 'b1' })?.href).toBe('https://biilocalfinder.com/notifications');
    expect(notificationLink('NEW_REVIEW', {})?.label).toBe('View review');
  });

  it('ignores a non-string bookingId', () => {
    expect(notificationLink('BOOKING_CREATED', { bookingId: 42 })?.href).toBe('https://biilocalfinder.com/notifications');
  });

  it('always defines a destination for every NotificationType', () => {
    for (const type of Object.values(NotificationType) as NotificationType[]) {
      expect(notificationLink(type, {})).toEqual(expect.objectContaining({ href: expect.any(String), label: expect.any(String) }));
    }
  });

  it('uses role dashboards and notification-center fallbacks', () => {
    process.env.WEB_URL = 'https://app.bii.example';
    expect(notificationLink('SYSTEM_ANNOUNCEMENT', {}, UserRole.ADMIN).href).toBe('https://app.bii.example/notifications');
    expect(notificationLink('SYSTEM_ANNOUNCEMENT', {}, UserRole.PROVIDER).href).toBe('https://app.bii.example/notifications');
    expect(notificationLink('UNKNOWN_TYPE' as NotificationType, {}, UserRole.ADMIN).href).toBe('https://app.bii.example/admin');
  });
});
