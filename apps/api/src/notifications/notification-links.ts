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

export function notificationLink(
  type: NotificationType,
  data: Record<string, unknown> | undefined,
  role?: UserRole,
): NotificationLink | null {
  const base = emailWebBaseUrl();
  const conversationId = str(data, 'conversationId');
  const requestId = str(data, 'requestId');
  const bookingId = str(data, 'bookingId');
  const disputeId = str(data, 'disputeId');
  const reviewId = str(data, 'reviewId');
  const providerId = str(data, 'providerId');

  if (type === 'PROVIDER_PERFORMANCE_SUMMARY') {
    return { href: `${base}/provider/analytics`, label: 'View performance' };
  }
  if (type === 'SERVICE_INFORMATION_REMINDER') {
    return { href: `${base}/provider/offerings`, label: 'Review services' };
  }
  if (type === 'FAVORITE_PROVIDER_UPDATE') {
    const offeringId = str(data, 'offeringId');
    return offeringId
      ? { href: `${base}/service-offerings/${offeringId}`, label: 'View new service' }
      : providerId ? { href: `${base}/providers/${providerId}`, label: 'View provider' } : null;
  }
  if (type === 'SERVICE_DISCOVERY_SUMMARY' || type === 'ENGAGEMENT_REENGAGEMENT') {
    return { href: `${base}/search`, label: 'Explore services' };
  }
  if (type === 'SERVICE_REQUEST_SUBMITTED' && requestId) {
    return { href: `${base}/requests/${requestId}`, label: 'View request' };
  }
  if (conversationId && (type === 'NEW_MESSAGE' || type === 'DISPUTE_RESPONSE')) {
    return { href: `${base}/messages/${conversationId}`, label: 'View message' };
  }
  if (requestId && ['NEW_SERVICE_REQUEST', 'NEW_QUOTE', 'QUOTE_REJECTED', 'QUOTE_UPDATED'].includes(type)) {
    const path = role !== undefined && role !== UserRole.PROVIDER ? 'requests' : 'provider/requests';
    return { href: `${base}/${path}/${requestId}`, label: 'View request' };
  }
  if (bookingId && ['QUOTE_ACCEPTED', 'BOOKING_CREATED', 'BOOKING_UPDATED', 'BOOKING_COMPLETED', 'BOOKING_REMINDER', 'BOOKING_CANCELLED', 'BOOKING_RESCHEDULED', 'BOOKING_STARTED', 'PAYMENT_INITIATED', 'PAYMENT_PENDING', 'PAYMENT_SUCCEEDED', 'PAYMENT_FAILED', 'REFUND_INITIATED', 'REFUND_COMPLETED'].includes(type)) {
    return { href: `${base}/bookings/${bookingId}`, label: 'View booking' };
  }
  if (disputeId && ['DISPUTE_OPENED', 'DISPUTE_RESPONSE', 'DISPUTE_UNDER_REVIEW', 'DISPUTE_RESOLVED'].includes(type)) {
    return { href: `${base}/disputes/${disputeId}`, label: 'View dispute' };
  }
  if (reviewId && ['NEW_REVIEW', 'REVIEW_RESPONSE', 'REVIEW_REPORTED', 'REVIEW_MODERATED', 'REVIEW_RATING_CHANGED'].includes(type)) {
    return { href: providerId ? `${base}/providers/${providerId}#reviews` : `${base}/providers`, label: 'View review' };
  }
  if (['VERIFICATION_UPDATED', 'VERIFICATION_EXPIRING', 'VERIFICATION_ADDITIONAL_INFO_REQUIRED', 'SERVICE_LISTING_APPROVED', 'SERVICE_LISTING_REJECTED', 'ACCOUNT_VERIFIED', 'PHONE_VERIFIED', 'FRAUD_REPORT_SUBMITTED', 'FRAUD_REPORT_UPDATE', 'TRUST_ALERT'].includes(type)) {
    return { href: `${base}/account/verification`, label: 'View verification' };
  }
  if (['ACCOUNT_WELCOME', 'ACCOUNT_UPDATED', 'ACCOUNT_RESTRICTED', 'ACCOUNT_RESTRICTION_LIFTED', 'PASSWORD_CHANGED', 'PASSWORD_RESET_REQUESTED', 'NEW_LOGIN', 'SECURITY_ALERT', 'SUBSCRIPTION_EXPIRING', 'SUBSCRIPTION_EXPIRED', 'SUBSCRIPTION_STARTED', 'SUBSCRIPTION_RENEWED', 'SUBSCRIPTION_PAYMENT_FAILED', 'SYSTEM_ANNOUNCEMENT', 'MAINTENANCE_SCHEDULED', 'POLICY_UPDATE', 'FEATURE_AVAILABLE'].includes(type)) {
    return { href: `${base}/account`, label: 'View account' };
  }
  if (['FAVORITE_PROVIDER_AVAILABLE', 'NEW_PROVIDER_MATCH'].includes(type)) {
    return { href: `${base}/saved-searches`, label: 'View saved searches' };
  }
  return null;
}
