import { workspaceInviteEmail } from './auth-email-templates';

describe('workspaceInviteEmail', () => {
  const originalWebUrl = process.env.WEB_URL;

  afterEach(() => {
    if (originalWebUrl === undefined) delete process.env.WEB_URL;
    else process.env.WEB_URL = originalWebUrl;
  });

  it('uses the production domain when WEB_URL is localhost', () => {
    process.env.WEB_URL = 'http://localhost:3000/';
    const email = workspaceInviteEmail('invitee@example.com', 'Northside', 'Aline', 'member', 'invite-token');

    expect(email.body).toContain('https://biilocalfinder.com/invite/invite-token');
    expect(email.html).toContain('href="https://biilocalfinder.com/invite/invite-token"');
  });

  it('uses the production domain when WEB_URL is unset', () => {
    delete process.env.WEB_URL;
    const email = workspaceInviteEmail('invitee@example.com', 'Northside', 'Aline', 'member', 'invite-token');

    expect(email.body).toContain('https://biilocalfinder.com/invite/invite-token');
  });
});