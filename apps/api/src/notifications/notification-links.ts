import { NotificationType, UserRole } from '@prisma/client';
import { emailWebBaseUrl } from '../common/utils/email-web-url';

export interface NotificationLink {
  href: string;
  label: string;
}

function str(data: Record<string, unknown> | undefined, key: string): string | undefined {
  const value = data?.[key];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

/** A page of our own website, never another address. */
export const isSitePath = (value: string) => /^\/(?![/\\])[^\s\\]*$/.test(value);

const TIP_PATHS: Record<string, string> = {
  hours: '/provider/availability',
  price: '/provider/offerings',
  photo: '/provider/profile',
  work: '/provider/portfolio',
  city: '/provider/service-areas',
  available: '/provider/profile',
  verify: '/provider/verification',
  experience: '/provider/profile',
  review: '/provider/reviews',
};
const tipPath = (step?: string) => TIP_PATHS[step ?? ''] ?? '/provider/dashboard';

export function notificationLink(
  type: NotificationType,
  data: Record<string, unknown> | undefined,
  role?: UserRole,
): NotificationLink {
  const base = emailWebBaseUrl();
  const conversationId = str(data, 'conversationId');
  const requestId = str(data, 'requestId');
  const bookingId = str(data, 'bookingId');
  const disputeId = str(data, 'disputeId');
  const reviewId = str(data, 'reviewId');
  const providerId = str(data, 'providerId');
  const offeringId = str(data, 'offeringId');
  const verificationId = str(data, 'verificationId');
  const transactionId = str(data, 'transactionId') ?? str(data, 'paymentId') ?? str(data, 'refundId');

  const fallbackPath = role === UserRole.ADMIN
    ? '/admin'
    : role === UserRole.PROVIDER
      ? '/provider/dashboard'
      : '/notifications';
  const fallback = { href: `${base}${fallbackPath}`, label: 'Open notifications' };

  const workspaceId = str(data, 'workspaceId');
  if (workspaceId && ['AGENCY_INVITATION', 'JOB_PASSED_ON'].includes(type)) {
    return { href: `${base}/dashboard/${workspaceId}/agency-jobs`, label: 'Open agency jobs' };
  }
  if (type === 'JOB_PASSED_ON_UPDATE') {
    if (bookingId) return { href: `${base}/bookings/${bookingId}`, label: 'View booking' };
    if (workspaceId) return { href: `${base}/dashboard/${workspaceId}/${str(data, 'view') ?? 'managed-providers'}`, label: 'Open' };
  }

  if (conversationId && ['NEW_MESSAGE', 'DISPUTE_RESPONSE', 'MESSAGE_UNREAD_REMINDER', 'CHAT_NO_QUOTE_REMINDER', 'HIRE_ASKED', 'HIRE_CLAIMED', 'HIRE_DENIED'].includes(type)) {
    return { href: `${base}/messages/${conversationId}`, label: 'View message' };
  }
  if (disputeId && ['DISPUTE_OPENED', 'DISPUTE_RESPONSE', 'DISPUTE_UNDER_REVIEW', 'DISPUTE_RESOLVED'].includes(type)) {
    return { href: `${base}/disputes/${disputeId}`, label: 'View dispute' };
  }
  if (bookingId && ['QUOTE_ACCEPTED', 'BOOKING_CREATED', 'BOOKING_UPDATED', 'BOOKING_COMPLETED', 'BOOKING_REMINDER', 'BOOKING_PENDING_RESPONSE_REMINDER', 'BOOKING_CANCELLED', 'BOOKING_RESCHEDULED', 'BOOKING_STARTED', 'BOOKING_ON_THE_WAY', 'BOOKING_ARRIVED', 'BOOKING_REGULAR_ASKED', 'BOOKING_REGULAR_YES', 'BOOKING_REGULAR_NO', 'BOOKING_REGULAR_STOPPED', 'BOOKING_VISIT_PLANNED', 'HIRE_CONFIRMED', 'PAYMENT_INITIATED', 'PAYMENT_PENDING', 'PAYMENT_SUCCEEDED', 'PAYMENT_FAILED', 'REFUND_INITIATED', 'REFUND_COMPLETED'].includes(type)) {
    return { href: `${base}/bookings/${bookingId}`, label: 'View booking' };
  }
  if (requestId && ['NEW_SERVICE_REQUEST', 'NEW_QUOTE', 'QUOTE_ACCEPTED', 'QUOTE_REJECTED', 'QUOTE_UPDATED', 'SERVICE_REQUEST_SUBMITTED', 'SERVICE_REQUEST_PENDING_REMINDER'].includes(type)) {
    const path = role === UserRole.CLIENT ? 'requests' : 'provider/requests';
    return { href: `${base}/${path}/${requestId}`, label: 'View request' };
  }
  if (offeringId && type === 'FAVORITE_PROVIDER_UPDATE') {
    return { href: `${base}/service-offerings/${offeringId}`, label: 'View service' };
  }
  if (requestId && type === 'OFFER_WAITING') return { href: `${base}/requests/${requestId}`, label: 'See the price' };
  if (providerId && type === 'BOOK_AGAIN') return { href: `${base}/requests/new?providerId=${providerId}`, label: 'Ask again' };
  if (type === 'PROVIDER_NEW_WORK' && providerId) return { href: `${base}/providers/${providerId}`, label: 'See the work' };
  if (type === 'HOME_REMINDER') {
    return providerId
      ? { href: `${base}/requests/new?providerId=${providerId}`, label: 'Ask again' }
      : { href: `${base}/find`, label: 'Find someone' };
  }
  if (type === 'PAST_CLIENT_WROTE') return { href: `${base}/admin/past-clients`, label: 'Check it' };
  if (type === 'APP_FAULT') return { href: `${base}/admin/faults`, label: 'Open the list' };
  if (type === 'PAST_CLIENT_SHOWN' && providerId) return { href: `${base}/providers/${providerId}#reviews`, label: 'Read it' };
  if (type === 'PROMISE_ASKED') return { href: `${base}/admin/promises`, label: 'Open the list' };
  if (type === 'PROMISE_ABOUT_YOU' && bookingId) return { href: `${base}/bookings/${bookingId}`, label: 'View booking' };
  if (type === 'FIND_SOMEONE_ASKED') return { href: `${base}/admin/find-someone`, label: 'Open the list' };
  if (type === 'FIRST_REQUEST_TIP') return { href: `${base}/find`, label: 'Find someone' };
  if (type === 'PROVIDER_DEMAND') return { href: `${base}/provider/requests`, label: 'See requests' };
  if (type === 'PROVIDER_TIP') return { href: `${base}${tipPath(str(data, 'step'))}`, label: 'Do it now' };
  // The form to rate a job is on the booking, not on the provider's page.
  if (bookingId && type === 'REVIEW_REQUEST') return { href: `${base}/bookings/${bookingId}`, label: 'Rate the job' };
  if (providerId && ['FAVORITE_PROVIDER_AVAILABLE', 'FAVORITE_PROVIDER_UPDATE', 'NEW_PROVIDER_MATCH'].includes(type)) {
    return { href: `${base}/providers/${providerId}`, label: 'View provider' };
  }
  if (providerId && ['NEW_REVIEW', 'REVIEW_REQUEST', 'REVIEW_RESPONSE', 'REVIEW_REPORTED', 'REVIEW_MODERATED', 'REVIEW_RATING_CHANGED'].includes(type)) {
    return { href: `${base}/providers/${providerId}${type === 'NEW_REVIEW' ? '#reviews' : ''}`, label: 'View review' };
  }
  if (['NEW_REVIEW', 'REVIEW_REQUEST', 'REVIEW_RESPONSE', 'REVIEW_REPORTED', 'REVIEW_MODERATED', 'REVIEW_RATING_CHANGED'].includes(type)) {
    return { href: `${base}${role === UserRole.PROVIDER ? '/provider/reviews' : '/search'}`, label: 'View review' };
  }
  if (['VERIFICATION_UPDATED', 'VERIFICATION_EXPIRING', 'VERIFICATION_ADDITIONAL_INFO_REQUIRED', 'VERIFICATION_PENDING_REMINDER', 'ACCOUNT_VERIFIED', 'PHONE_VERIFIED'].includes(type)) {
    const path = role === UserRole.ADMIN && verificationId
      ? `/admin/verifications/${verificationId}`
      : role === UserRole.PROVIDER
        ? '/provider/verification'
        : '/account/verification';
    return { href: `${base}${path}`, label: 'View verification' };
  }
  if (['SERVICE_LISTING_APPROVED', 'SERVICE_LISTING_REJECTED'].includes(type)) {
    return { href: `${base}${offeringId ? `/service-offerings/${offeringId}` : '/provider/offerings'}`, label: 'View service' };
  }
  if (['FRAUD_REPORT_SUBMITTED', 'FRAUD_REPORT_UPDATE', 'TRUST_ALERT', 'ACCOUNT_RESTRICTED', 'ACCOUNT_RESTRICTION_LIFTED'].includes(type)) {
    return { href: `${base}${role === UserRole.ADMIN ? '/admin/trust-safety' : '/account'}`, label: role === UserRole.ADMIN ? 'Review trust and safety' : 'View account status' };
  }
  if (['SUBSCRIPTION_EXPIRING', 'SUBSCRIPTION_EXPIRED', 'SUBSCRIPTION_STARTED', 'SUBSCRIPTION_RENEWED', 'SUBSCRIPTION_PAYMENT_FAILED'].includes(type)) {
    return { href: `${base}${role === UserRole.ADMIN ? '/admin/subscriptions' : '/dashboard'}`, label: 'Manage subscription' };
  }
  if (['PAYMENT_INITIATED', 'PAYMENT_PENDING', 'PAYMENT_SUCCEEDED', 'PAYMENT_FAILED', 'REFUND_INITIATED', 'REFUND_COMPLETED'].includes(type)) {
    return { href: `${base}${transactionId ? `/account?transaction=${encodeURIComponent(transactionId)}` : '/dashboard'}`, label: 'View transaction' };
  }
  if (type === 'PROVIDER_PERFORMANCE_SUMMARY') return { href: `${base}/provider/analytics`, label: 'View performance' };
  if (type === 'SERVICE_INFORMATION_REMINDER') return { href: `${base}/provider/offerings`, label: 'Review services' };
  if (type === 'SERVICE_DISCOVERY_SUMMARY' || type === 'ENGAGEMENT_REENGAGEMENT') return { href: `${base}/search`, label: 'Explore services' };
  if (type === 'NEW_PROVIDER_MATCH') return { href: `${base}/saved-searches`, label: 'View saved searches' };
  if (type === 'FAVORITE_PROVIDER_AVAILABLE') return providerId ? { href: `${base}/providers/${providerId}`, label: 'View provider' } : { href: `${base}/search`, label: 'Explore providers' };
  if (type === 'PROFILE_INCOMPLETE_REMINDER') return { href: `${base}${str(data, 'step') ? '/provider/onboarding' : '/provider/profile'}`, label: 'Complete profile' };
  if (type === 'PHONE_VERIFICATION_REMINDER' || type === 'PHONE_VERIFIED') return { href: `${base}/verify-email`, label: 'Verify phone' };
  if (['ACCOUNT_WELCOME', 'ACCOUNT_UPDATED', 'ACCOUNT_RESTRICTION_LIFTED', 'ACCOUNT_RESTRICTED'].includes(type)) return { href: `${base}/account`, label: 'View account' };
  if (['PASSWORD_CHANGED', 'PASSWORD_RESET_REQUESTED', 'NEW_LOGIN', 'SECURITY_ALERT'].includes(type)) return { href: `${base}/account`, label: 'Open security settings' };
  const page = str(data, 'link');
  if (page && isSitePath(page) && ['SYSTEM_ANNOUNCEMENT', 'FEATURE_AVAILABLE'].includes(type)) return { href: `${base}${page}`, label: 'Open' };
  if (['SYSTEM_ANNOUNCEMENT', 'MAINTENANCE_SCHEDULED', 'POLICY_UPDATE', 'FEATURE_AVAILABLE'].includes(type)) return { href: `${base}/notifications`, label: 'View notification' };

  return fallback;
}
