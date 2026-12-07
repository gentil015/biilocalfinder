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
});