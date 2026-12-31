import { EmailMessage } from '../notifications/channels/email-sender';
import { emailWebBaseUrl } from '../common/utils/email-web-url';

const EXPIRY_MINUTES = Number(process.env.PASSWORD_RESET_EXPIRES_MINUTES ?? 10);
const EMAIL_VERIFICATION_EXPIRY_MINUTES = 10;

export function passwordResetCodeEmail(to: string, firstName: string, code: string): EmailMessage {
  return {
    to,
    subject: 'Your Bii Localfinder password reset code',
    body: [
      `Hi ${firstName},`,
      '',
      'We received a request to reset the password for your Bii Localfinder account.',
      '',
      `Your verification code: ${code}`,
      '',
      `The code expires in ${EXPIRY_MINUTES} minutes and can only be used once.`,
      '',
      "If you didn't request this, you can ignore this email — your current password still works and nothing has changed.",
    ].join('\n'),
    html: `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f6f6f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#1c1917;">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:12px;padding:32px;">
      <h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;">Reset your password</h1>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">Hi ${escapeHtml(firstName)},</p>
      <p style="margin:0 0 24px;font-size:15px;line-height:1.6;">We received a request to reset the password for your Bii Localfinder account.</p>
      <p style="margin:0 0 28px;text-align:center;font-size:32px;letter-spacing:12px;font-weight:700;">${escapeHtml(code)}</p>
      <p style="margin:0;font-size:13px;line-height:1.6;color:#57534e;">This code expires in ${EXPIRY_MINUTES} minutes and can only be used once. If you didn't request it, ignore this email — your current password still works and nothing has changed.</p>
    </div>
  </body>
</html>`,
  };
}

/** The device is there so that a login by someone else stands out. */
export function adminLoginCodeEmail(to: string, firstName: string, code: string, device: string): EmailMessage {
  const warning = 'If this was not you, someone knows the admin password. Change it now with “Forgot password”, and give this code to nobody.';
  return {
    to,
    subject: `${code} is your BII admin code`,
    body: [
      `Hi ${firstName},`,
      '',
      `Someone is logging in to the BII LocalFinder admin from ${device}.`,
      '',
      `Your code: ${code}`,
      '',
      'It works for 10 minutes, one time.',
      '',
      warning,
    ].join('\n'),
    html: `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f5f5f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#17181a;">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:24px;padding:32px;">
      <h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;">Your admin code</h1>
      <p style="margin:0 0 24px;font-size:15px;line-height:1.6;">Hi ${escapeHtml(firstName)}, someone is logging in to the BII LocalFinder admin from ${escapeHtml(device)}.</p>
      <p style="margin:0 0 28px;text-align:center;font-size:32px;letter-spacing:12px;font-weight:700;">${code}</p>
      <p style="margin:0;font-size:13px;line-height:1.6;color:#4a4c51;">It works for 10 minutes, one time. ${warning}</p>
    </div>
  </body>
</html>`,
  };
}

/** Tells whoever runs the platform that someone joined. */
export function newUserEmail(
  to: string,
  user: { id: string; firstName: string; lastName: string; role: string; email?: string | null; phone?: string | null; createdAt?: Date },
  source: 'password' | 'google',
): EmailMessage {
  const kind = user.role === 'PROVIDER' ? 'provider' : 'client';
  // A name is free text: it must stay on one line in the subject.
  const name = `${user.firstName} ${user.lastName}`.replace(/\s+/g, ' ').trim().slice(0, 80);
  const joined = (user.createdAt ?? new Date()).toLocaleString('en-GB', { timeZone: 'Africa/Kigali', dateStyle: 'medium', timeStyle: 'short' });
  const facts: [string, string][] = [
    ['Name', name],
    ['Joined as', kind],
    ['Phone', user.phone || 'not given'],
    ['Email', user.email || 'not given'],
    ['Signed up with', source === 'google' ? 'Google' : 'a password'],
    ['Time in Kigali', joined],
  ];
  const href = `${emailWebBaseUrl()}/admin/users/${user.id}`;
  return {
    to,
    subject: `New ${kind}: ${name}`,
    body: [`A new ${kind} joined BII LocalFinder.`, '', ...facts.map(([label, value]) => `${label}: ${value}`), '', `See the account: ${href}`].join('\n'),
    html: `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f5f5f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#17181a;">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:24px;padding:32px;">
      <h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;">A new ${kind} joined</h1>
      <table role="presentation" style="margin:0 0 24px;font-size:15px;line-height:1.6;border-collapse:collapse;">
        ${facts.map(([label, value]) => `<tr><td style="padding:4px 16px 4px 0;color:#4a4c51;">${label}</td><td style="padding:4px 0;font-weight:600;">${escapeHtml(value)}</td></tr>`).join('')}
      </table>
      <a href="${escapeHtml(href)}" style="display:inline-block;background:#17181a;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:999px;font-size:15px;font-weight:600;">See the account</a>
    </div>
  </body>
</html>`,
  };
}

export function emailVerificationCodeEmail(to: string, firstName: string, code: string): EmailMessage {
  return {
    to,
    subject: 'Verify your Bii Localfinder email',
    body: [
      `Hi ${firstName},`,
      '',
      'Confirm your email address to finish setting up your Bii Localfinder account.',
      '',
      `Your verification code: ${code}`,
      '',
      `The code expires in ${EMAIL_VERIFICATION_EXPIRY_MINUTES} minutes and can only be used once.`,
      '',
      "If you didn't create this account, you can ignore this email.",
    ].join('\n'),
    html: `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f6f6f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#1c1917;">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:12px;padding:32px;">
      <h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;">Verify your email</h1>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">Hi ${escapeHtml(firstName)},</p>
      <p style="margin:0 0 24px;font-size:15px;line-height:1.6;">Confirm your email address to finish setting up your Bii Localfinder account.</p>
      <p style="margin:0 0 28px;text-align:center;font-size:32px;letter-spacing:12px;font-weight:700;">${escapeHtml(code)}</p>
      <p style="margin:0;font-size:13px;line-height:1.6;color:#57534e;">This code expires in ${EMAIL_VERIFICATION_EXPIRY_MINUTES} minutes and can only be used once. If you didn't create this account, ignore this email.</p>
    </div>
  </body>
</html>`,
  };
}

// firstName is user-supplied at registration, so it is interpolated into HTML.
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}


export function agencyInviteEmail(to: string, agencyName: string): EmailMessage {
  const href = `${emailWebBaseUrl()}/dashboard`;
  return {
    to,
    subject: `${agencyName} wants to work with you`,
    body: [
      'Hi,',
      '',
      `${agencyName} wants to send you jobs on Bii Localfinder.`,
      'You decide on each job, and you keep your own account and clients.',
      '',
      `Sign in, or create a provider account with this email address, then open "Agency jobs": ${href}`,
      '',
      'If you were not expecting this, you can ignore this email.',
    ].join('\n'),
    html: `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f6f8f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#10243e;">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:12px;padding:32px;">
      <h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;">${escapeHtml(agencyName)} wants to work with you</h1>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">They want to send you jobs on Bii Localfinder. You decide on each job, and you keep your own account and clients.</p>
      <p style="margin:0 0 24px;"><a href="${escapeHtml(href)}" style="display:inline-block;background:#0f5c4d;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:10px;font-size:15px;font-weight:600;">Open agency jobs</a></p>
      <p style="margin:0;font-size:13px;line-height:1.6;color:#3d4d5f;">Sign in, or create a provider account with this email address. If you were not expecting this, you can ignore this email.</p>
    </div>
  </body>
</html>`,
  };
}

export function workspaceInviteEmail(
  to: string,
  workspaceName: string,
  inviterName: string,
  role: string,
  token: string,
): EmailMessage {
  const base = emailWebBaseUrl();
  const href = `${base}/invite/${encodeURIComponent(token)}`;
  return {
    to,
    subject: `You're invited to join ${workspaceName}`,
    body: [
      `Hi,`,
      '',
      `${inviterName} invited you to join ${workspaceName} on Bii Localfinder as ${role.toLowerCase()}.`,
      '',
      'Accept the invitation:',
      href,
      '',
      'This invitation expires in 7 days. If you were not expecting it, you can ignore this email.',
    ].join('\n'),
    html: `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f6f6f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#1c1917;">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:12px;padding:32px;">
      <h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;">Join ${escapeHtml(workspaceName)}</h1>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">${escapeHtml(inviterName)} invited you to join ${escapeHtml(workspaceName)} on Bii Localfinder as ${escapeHtml(role.toLowerCase())}.</p>
      <p style="margin:0 0 24px;"><a href="${escapeHtml(href)}" style="display:inline-block;background:#166534;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:10px;font-size:15px;font-weight:600;">Accept invitation</a></p>
      <p style="margin:0;font-size:13px;line-height:1.6;color:#57534e;">This invitation expires in 7 days. If you were not expecting it, you can ignore this email.</p>
    </div>
  </body>
</html>`,
  };
}
