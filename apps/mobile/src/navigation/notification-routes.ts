import type { Href } from 'expo-router';
import type { ActiveExperience } from '@/src/stores/app.store';

export interface NotificationRouteInput {
  type?: string | null;
  data?: Record<string, unknown> | null;
  actionUrl?: string | null;
  url?: string | null;
}

function stringData(data: Record<string, unknown> | null | undefined, key: string): string | null {
  const value = data?.[key];
  return typeof value === 'string' && value ? value : null;
}

/** Pages of the website that have another name in the app. */
const PAGES: Record<string, Href> = {
  '/find': '/find',
  '/promise': '/promise',
  '/prices': '/prices',
  '/requests': '/requests',
  '/settings/notifications': '/notifications?tab=preferences',
  '/provider/dashboard': '/provider',
  '/provider/onboarding': '/provider/onboarding',
  '/provider/requests': '/provider/requests',
  '/provider/availability': '/availability',
  '/provider/portfolio': '/provider/portfolio',
  '/provider/profile': '/provider/profile',
  '/provider/service-areas': '/provider/service-areas',
  '/provider/analytics': '/provider/insights',
};

export function routeForNotification(
  input: NotificationRouteInput,
  role?: string,
  activeExperience?: ActiveExperience | null,
): Href {
  const data = input.data;
  const actionUrl = input.actionUrl ?? input.url;
  if (actionUrl) {
    try {
      const pathname = actionUrl.startsWith('/')
        ? actionUrl.split('?')[0]
        : new URL(actionUrl).pathname;
      if (pathname === '/requests/new') {
        const providerId = actionUrl.match(/[?&]providerId=([\w-]+)/)?.[1];
        return { pathname: '/request/new', params: providerId ? { providerId } : {} };
      }
      const page = PAGES[pathname];
      if (page) return page;
      const id = (segment: string) => {
        const match = pathname.match(new RegExp(`/${segment}/([^/?#]+)`));
        return match?.[1] ? decodeURIComponent(match[1]) : null;
      };
      const conversationId = id('messages');
      if (conversationId) return { pathname: '/messages/[id]', params: { id: conversationId } };
      const bookingId = id('bookings');
      if (bookingId) return { pathname: '/booking/[id]', params: { id: bookingId } };
      const disputeId = id('disputes');
      if (disputeId) return { pathname: '/disputes/[id]', params: { id: disputeId } };
      const providerRequestId = id('provider/requests');
      if (providerRequestId) return { pathname: '/provider/request/[id]', params: { id: providerRequestId } };
      const requestId = id('requests');
      if (requestId) return { pathname: '/request/[id]', params: { id: requestId } };
      const providerId = id('providers');
      if (providerId) return { pathname: '/provider/[id]', params: { id: providerId } };
      if (pathname === '/provider/offerings' || pathname.startsWith('/service-offerings/')) return '/provider/services';
      if (pathname === '/provider/reviews') return '/reviews';
      if (pathname === '/provider/verification' || pathname === '/account/verification') return '/verification';
      if (pathname === '/provider/subscription') return '/provider/subscription';
      if (pathname === '/account/profile') return '/account';
      if (pathname === '/account' || pathname === '/verify-email') return pathname === '/verify-email' ? '/verify-email' : '/account';
      if (pathname === '/saved-searches') return '/saved-searches';
      if (pathname === '/search') return '/search';
    } catch {}
  }
  const screen = stringData(data, 'screen');
  if (screen === 'DISCOVERIES') return '/search';
  if (screen === 'PROVIDER_ANALYTICS') return '/provider';
  if (screen === 'PROVIDER_SERVICES') return '/provider/services';
  const savedSearchId = stringData(data, 'savedSearchId');
  if (savedSearchId) return '/saved-searches';
  const conversationId = stringData(data, 'conversationId');
  if (conversationId) return { pathname: '/messages/[id]', params: { id: conversationId } };
  const disputeId = stringData(data, 'disputeId');
  if (disputeId) return { pathname: '/disputes/[id]', params: { id: disputeId } };
  const bookingId = stringData(data, 'bookingId');
  if (bookingId) return { pathname: '/booking/[id]', params: { id: bookingId } };
  const requestId = stringData(data, 'requestId');
  if (requestId) {
    const providerRoute = activeExperience ? activeExperience === 'provider' : role === 'PROVIDER';
    return providerRoute
      ? { pathname: '/provider/request/[id]', params: { id: requestId } }
      : { pathname: '/request/[id]', params: { id: requestId } };
  }
  const providerId = stringData(data, 'providerId');
  if (providerId) return { pathname: '/provider/[id]', params: { id: providerId } };
  const type = input.type ?? stringData(data, 'type') ?? '';
  if (['SERVICE_DISCOVERY_SUMMARY', 'ENGAGEMENT_REENGAGEMENT'].includes(type)) return '/search';
  if (type === 'PROVIDER_PERFORMANCE_SUMMARY') return '/provider';
  if (['VERIFICATION_UPDATED', 'VERIFICATION_EXPIRING', 'VERIFICATION_ADDITIONAL_INFO_REQUIRED', 'SERVICE_LISTING_APPROVED', 'SERVICE_LISTING_REJECTED', 'FRAUD_REPORT_SUBMITTED', 'FRAUD_REPORT_UPDATE', 'TRUST_ALERT', 'ACCOUNT_VERIFIED', 'PHONE_VERIFIED'].includes(type)) return '/verification';
  if (['PAST_CLIENT_SHOWN', 'NEW_REVIEW', 'REVIEW_RESPONSE', 'REVIEW_REPORTED', 'REVIEW_MODERATED', 'REVIEW_RATING_CHANGED'].includes(type)) return '/reviews';
  if (['PAYMENT_INITIATED', 'PAYMENT_PENDING', 'PAYMENT_SUCCEEDED', 'PAYMENT_FAILED', 'REFUND_INITIATED', 'REFUND_COMPLETED', 'SUBSCRIPTION_EXPIRING', 'SUBSCRIPTION_EXPIRED', 'SUBSCRIPTION_STARTED', 'SUBSCRIPTION_RENEWED', 'SUBSCRIPTION_PAYMENT_FAILED'].includes(type)) return '/account';
  if (['ACCOUNT_WELCOME', 'ACCOUNT_UPDATED', 'ACCOUNT_RESTRICTED', 'ACCOUNT_RESTRICTION_LIFTED', 'PASSWORD_CHANGED', 'PASSWORD_RESET_REQUESTED', 'NEW_LOGIN', 'SECURITY_ALERT', 'SYSTEM_ANNOUNCEMENT', 'MAINTENANCE_SCHEDULED', 'POLICY_UPDATE', 'FEATURE_AVAILABLE'].includes(type)) return '/account';
  return role === 'ADMIN' ? '/account' : '/notifications';
}
