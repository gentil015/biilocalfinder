interface NotificationLike {
  type: string;
  data?: Record<string, unknown> | null;
  actionUrl?: string | null;
  actionLabel?: string | null;
}

function stringData(item: NotificationLike, key: string): string | null {
  const value = item.data?.[key];
  return typeof value === 'string' ? value : null;
}

export function notificationHref(item: NotificationLike, isProvider: boolean, isAdmin = false): string {
  if (item.actionUrl) {
    try {
      const url = new URL(item.actionUrl);
      return `${url.pathname}${url.search}${url.hash}`;
    } catch {
      if (item.actionUrl.startsWith('/')) return item.actionUrl;
    }
  }
  const fallback = isAdmin ? '/admin' : isProvider ? '/provider/dashboard' : '/notifications';
  const bookingId = stringData(item, 'bookingId');
  const requestId = stringData(item, 'requestId');
  const conversationId = stringData(item, 'conversationId');
  const disputeId = stringData(item, 'disputeId');
  const providerId = stringData(item, 'providerId');
  const savedSearchId = stringData(item, 'savedSearchId');

  switch (item.type) {
    case 'SERVICE_REQUEST_SUBMITTED':
      return requestId ? `/requests/${requestId}` : fallback;
    case 'SERVICE_DISCOVERY_SUMMARY':
    case 'ENGAGEMENT_REENGAGEMENT':
      return '/search';
    case 'PROVIDER_PERFORMANCE_SUMMARY':
      return '/provider/analytics';
    case 'SERVICE_INFORMATION_REMINDER':
      return '/provider/offerings';
    case 'PROVIDER_NEW_WORK':
      return providerId ? `/providers/${providerId}` : fallback;
    case 'PAST_CLIENT_WROTE':
      return '/admin/past-clients';
    case 'APP_FAULT':
      return '/admin/faults';
    case 'PROMISE_ASKED':
      return '/admin/promises';
    case 'HIRE_CONFIRMED':
    case 'PROMISE_ABOUT_YOU':
      return bookingId ? `/bookings/${bookingId}` : fallback;
    case 'FIND_SOMEONE_ASKED':
      return '/admin/find-someone';
    case 'HOME_REMINDER':
      return providerId ? `/requests/new?providerId=${providerId}` : '/find';
    case 'FAVORITE_PROVIDER_UPDATE': {
      const offeringId = stringData(item, 'offeringId');
      return offeringId ? `/service-offerings/${offeringId}` : providerId ? `/providers/${providerId}` : fallback;
    }
    case 'NEW_MESSAGE':
    case 'MESSAGE_UNREAD_REMINDER':
    case 'CHAT_NO_QUOTE_REMINDER':
    case 'HIRE_ASKED':
    case 'HIRE_CLAIMED':
    case 'HIRE_DENIED':
    case 'DISPUTE_RESPONSE':
      return conversationId ? `/messages/${conversationId}` : disputeId ? `/disputes/${disputeId}` : fallback;
    case 'NEW_SERVICE_REQUEST':
    case 'SERVICE_REQUEST_PENDING_REMINDER':
      return requestId ? `/provider/requests/${requestId}` : fallback;
    case 'NEW_QUOTE':
    case 'QUOTE_ACCEPTED':
    case 'QUOTE_REJECTED':
    case 'QUOTE_UPDATED':
      if (bookingId) return `/bookings/${bookingId}`;
      if (requestId) return isProvider ? `/provider/requests/${requestId}` : `/requests/${requestId}`;
      return isProvider ? '/provider/requests' : '/requests';
    case 'BOOKING_CREATED':
    case 'BOOKING_UPDATED':
    case 'BOOKING_COMPLETED':
    case 'BOOKING_REMINDER':
    case 'BOOKING_PENDING_RESPONSE_REMINDER':
    case 'BOOKING_CANCELLED':
    case 'BOOKING_RESCHEDULED':
    case 'BOOKING_STARTED':
    case 'BOOKING_ON_THE_WAY':
    case 'BOOKING_ARRIVED':
    case 'BOOKING_REGULAR_ASKED':
    case 'BOOKING_REGULAR_YES':
    case 'BOOKING_REGULAR_NO':
    case 'BOOKING_REGULAR_STOPPED':
    case 'BOOKING_VISIT_PLANNED':
    case 'PAYMENT_INITIATED':
    case 'PAYMENT_PENDING':
    case 'PAYMENT_SUCCEEDED':
    case 'PAYMENT_FAILED':
    case 'REFUND_INITIATED':
    case 'REFUND_COMPLETED':
      return bookingId ? `/bookings/${bookingId}` : fallback;
    case 'AGENCY_INVITATION':
    case 'JOB_PASSED_ON':
    case 'JOB_PASSED_ON_UPDATE': {
      if (bookingId) return `/bookings/${bookingId}`;
      const workspaceId = stringData(item, 'workspaceId');
      if (!workspaceId) return fallback;
      return `/dashboard/${workspaceId}/${item.type === 'JOB_PASSED_ON_UPDATE' && stringData(item, 'view') === 'managed-providers' ? 'managed-providers' : 'agency-jobs'}`;
    }
    case 'NEW_REVIEW':
    case 'PAST_CLIENT_SHOWN':
    case 'REVIEW_REQUEST':
    case 'REVIEW_MODERATED':
    case 'REVIEW_RATING_CHANGED':
    case 'REVIEW_REPORTED':
      return providerId ? `/providers/${providerId}#reviews` : '/search';
    case 'REVIEW_RESPONSE':
      return providerId ? `/providers/${providerId}` : fallback;
    case 'VERIFICATION_UPDATED':
    case 'VERIFICATION_EXPIRING':
    case 'VERIFICATION_ADDITIONAL_INFO_REQUIRED':
    case 'VERIFICATION_PENDING_REMINDER':
    case 'SERVICE_LISTING_APPROVED':
    case 'SERVICE_LISTING_REJECTED':
    case 'ACCOUNT_VERIFIED':
    case 'PHONE_VERIFIED':
    case 'FRAUD_REPORT_SUBMITTED':
    case 'FRAUD_REPORT_UPDATE':
    case 'TRUST_ALERT':
      return isProvider ? '/provider/verification' : '/account/verification';
    case 'SUBSCRIPTION_EXPIRING':
    case 'SUBSCRIPTION_EXPIRED':
    case 'SUBSCRIPTION_STARTED':
    case 'SUBSCRIPTION_RENEWED':
    case 'SUBSCRIPTION_PAYMENT_FAILED':
      return '/dashboard';
    case 'FAVORITE_PROVIDER_AVAILABLE':
      return providerId ? `/providers/${providerId}` : fallback;
    case 'NEW_PROVIDER_MATCH':
      return savedSearchId ? '/saved-searches' : `/saved-searches`;
    case 'DISPUTE_OPENED':
    case 'DISPUTE_UNDER_REVIEW':
    case 'DISPUTE_RESOLVED':
      return disputeId ? `/disputes/${disputeId}` : fallback;
    case 'PROFILE_INCOMPLETE_REMINDER':
      return isProvider ? (item.data?.step ? '/provider/onboarding' : '/provider/profile') : '/account';
    case 'ACCOUNT_WELCOME':
    case 'ACCOUNT_UPDATED':
    case 'PHONE_VERIFICATION_REMINDER':
    case 'ACCOUNT_RESTRICTED':
    case 'ACCOUNT_RESTRICTION_LIFTED':
    case 'PASSWORD_CHANGED':
    case 'PASSWORD_RESET_REQUESTED':
    case 'NEW_LOGIN':
    case 'SECURITY_ALERT':
    case 'SYSTEM_ANNOUNCEMENT':
    case 'MAINTENANCE_SCHEDULED':
    case 'POLICY_UPDATE':
    case 'FEATURE_AVAILABLE':
      return '/account';
    default:
      return fallback;
  }
}
