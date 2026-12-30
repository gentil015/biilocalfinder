import { translateNotification } from './notification-templates';

describe('translateNotification request submission copy', () => {
  it('writes a price so that people can read it', () => {
    const copy = translateNotification({ type: 'NEW_QUOTE', title: 'x', data: { amount: 60000, currency: 'RWF' }, locale: 'en' });
    expect(copy.body).toContain('60,000 RWF');
  });

  it('explains the next step in English', () => {
    expect(
      translateNotification({
        type: 'SERVICE_REQUEST_SUBMITTED',
        title: 'fallback title',
        body: 'fallback body',
        data: { serviceName: 'plumbing' },
        locale: 'en',
      }),
    ).toEqual({
      title: 'Your request has been sent!',
      body: 'Your request for plumbing was submitted successfully. We are connecting it with suitable providers. Wait for a response; we will let you know when they reply.',
    });
  });

  it('uses Kinyarwanda when it is the user language', () => {
    const copy = translateNotification({
      type: 'SERVICE_REQUEST_SUBMITTED',
      title: 'fallback title',
      data: { serviceName: 'amazi' },
      locale: 'rw',
    });
    expect(copy.title).toBe('Icyifuzo cyawe cyoherejwe!');
    expect(copy.body).toContain('amazi');
  });

  it.each(['sw', 'es'] as const)('uses %s copy and keeps placeholders filled', (locale) => {
    const copy = translateNotification({
      type: 'SERVICE_REQUEST_SUBMITTED',
      title: 'fallback title',
      data: { serviceName: 'plumbing' },
      locale,
    });
    expect(copy.title).not.toBe('Your request has been sent!');
    expect(copy.body).toContain('plumbing');
    expect(copy.body).not.toContain('{serviceName}');
  });

  it('falls back to English for an unknown locale', () => {
    const copy = translateNotification({
      type: 'SERVICE_REQUEST_SUBMITTED',
      title: 'fallback title',
      data: { serviceName: 'plumbing' },
      locale: 'de',
    });
    expect(copy.title).toBe('Your request has been sent!');
  });
});
describe('words that are missing', () => {
  it('never shows a gap to a person', () => {
    expect(translateNotification({ type: 'NEW_SERVICE_REQUEST', title: 'New request', body: 'Fix a tap', data: {}, locale: 'en' })).toEqual({
      title: 'New service request',
      body: 'Fix a tap',
    });
  });

  it('keeps the words of an admin, whatever the topic', () => {
    for (const type of ['SYSTEM_ANNOUNCEMENT', 'BOOKING_CREATED'] as const) {
      expect(translateNotification({ type, title: 'Closed on 1 January', body: 'Happy new year', data: { broadcastId: 'b' }, locale: 'rw' })).toEqual({
        title: 'Closed on 1 January',
        body: 'Happy new year',
      });
    }
  });
});

it('says "a new device" in the reader\'s own language', () => {
  const copy = translateNotification({ type: 'NEW_LOGIN', title: 'New sign-in', body: 'x', locale: 'rw', data: { deviceName: 'a new device' } });
  expect(copy.body).toContain('gikoresho gishya');
});
