import { translateNotification } from './notification-templates';

describe('translateNotification request submission copy', () => {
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