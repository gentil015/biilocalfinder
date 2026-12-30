import { apiRequest } from '../client';
import type { AccountContact } from '@/src/utils/account-contact';
import type { AuthTokens } from '@/src/types/api';

export interface RegisterDto {
  email?: string;
  password: string;
  firstName: string;
  lastName: string;
  role: 'CLIENT' | 'PROVIDER';
  termsAccepted: true;
  termsVersion: string;
  phone?: string;
  countryCode?: string;
}

export interface LoginDto {
  email?: string;
  phone?: string;
  countryCode?: string;
  password: string;
}

export interface GoogleAuthDto {
  idToken: string;
  role?: 'CLIENT' | 'PROVIDER';
  termsAccepted?: true;
  termsVersion?: string;
  countryCode?: string;
}

export interface GoogleLinkDto {
  idToken: string;
  password: string;
}

export interface GoogleCompleteDto {
  onboardingToken: string;
  role: 'CLIENT' | 'PROVIDER';
  termsAccepted: true;
  termsVersion: string;
  countryCode?: string;
}

export interface GoogleDisconnectDto {
  password?: string;
}

export interface GoogleLinkStatus {
  linked: boolean;
  googleEmail: string | null;
  hasPassword: boolean;
}

export type GoogleAuthResult = AuthTokens | {
  requiresOnboarding: true;
  code: 'GOOGLE_ONBOARDING_REQUIRED';
  onboardingToken: string;
  email: string;
  firstName?: string;
  lastName?: string;
};

export const authApi = {
  register: (dto: RegisterDto) =>
    apiRequest<AuthTokens>('/auth/register', { method: 'POST', body: JSON.stringify(dto), auth: false }),

  login: (dto: LoginDto) =>
    apiRequest<AuthTokens>('/auth/login', { method: 'POST', body: JSON.stringify(dto), auth: false }),

  /** The second step of an admin login. */
  adminCode: (dto: { challenge: string; code: string }) =>
    apiRequest<AuthTokens>('/auth/admin-code', { method: 'POST', body: JSON.stringify(dto), auth: false }),

  google: (dto: GoogleAuthDto) =>
    apiRequest<GoogleAuthResult>('/auth/google', { method: 'POST', body: JSON.stringify(dto), auth: false }),

  googleLink: (dto: GoogleLinkDto) =>
    apiRequest<AuthTokens>('/auth/google/link', { method: 'POST', body: JSON.stringify(dto), auth: false }),

  googleComplete: (dto: GoogleCompleteDto) =>
    apiRequest<AuthTokens>('/auth/google/complete', { method: 'POST', body: JSON.stringify(dto), auth: false }),

  googleStatus: () => apiRequest<GoogleLinkStatus>('/auth/google/status'),

  googleConnect: (dto: { idToken: string }) =>
    apiRequest<GoogleLinkStatus>('/auth/google/connect', { method: 'POST', body: JSON.stringify(dto) }),

  googleDisconnect: (dto: GoogleDisconnectDto = {}) =>
    apiRequest<GoogleLinkStatus>('/auth/google/disconnect', { method: 'POST', body: JSON.stringify(dto) }),

  logout: (refreshToken: string) =>
    apiRequest<null>('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken }) }),

  requestPasswordReset: (contact: AccountContact) =>
    apiRequest<{ sms?: boolean }>('/auth/password-reset/request', {
      method: 'POST',
      body: JSON.stringify(contact),
      auth: false,
    }),

  resetPassword: (contact: AccountContact, token: string, newPassword: string) =>
    apiRequest<null>('/auth/password-reset/confirm', {
      method: 'POST',
      body: JSON.stringify({ ...contact, token, newPassword }),
      auth: false,
    }),

  // Email is the only contact channel that can be verified now.
  requestContactCode: (channel: 'EMAIL') =>
    apiRequest<null>('/verification/contact/request', {
      method: 'POST',
      body: JSON.stringify({ channel }),
    }),

  confirmContactCode: (channel: 'EMAIL', code: string) =>
    apiRequest<null>('/verification/contact/confirm', {
      method: 'POST',
      body: JSON.stringify({ channel, code }),
    }),
};
