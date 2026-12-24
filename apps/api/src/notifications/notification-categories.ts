import { NotificationCategory, NotificationType } from '@prisma/client';

export type NotificationPriority = 'critical' | 'high' | 'normal' | 'low';
export type NotificationChannel = 'inApp' | 'push' | 'email' | 'sms' | 'whatsapp';

export const NOTIFICATION_TYPE_CATEGORY: Record<NotificationType, NotificationCategory> = {
  NEW_SERVICE_REQUEST: 'QUOTES',
  NEW_QUOTE: 'QUOTES',
  QUOTE_ACCEPTED: 'QUOTES',
  QUOTE_REJECTED: 'QUOTES',
  QUOTE_UPDATED: 'QUOTES',
  NEW_MESSAGE: 'MESSAGES',
  MESSAGE_UNREAD_REMINDER: 'MESSAGES',
  BOOKING_CREATED: 'BOOKINGS',
  BOOKING_UPDATED: 'BOOKINGS',
  BOOKING_COMPLETED: 'BOOKINGS',
  BOOKING_REMINDER: 'BOOKINGS',
  BOOKING_PENDING_RESPONSE_REMINDER: 'BOOKINGS',
  BOOKING_CANCELLED: 'BOOKINGS',
  BOOKING_RESCHEDULED: 'BOOKINGS',
  BOOKING_STARTED: 'BOOKINGS',
  AGENCY_INVITATION: 'BOOKINGS',
  JOB_PASSED_ON: 'BOOKINGS',
  JOB_PASSED_ON_UPDATE: 'BOOKINGS',
  DISPUTE_OPENED: 'BOOKINGS',
  DISPUTE_RESPONSE: 'BOOKINGS',
  DISPUTE_UNDER_REVIEW: 'BOOKINGS',
  DISPUTE_RESOLVED: 'BOOKINGS',
  NEW_REVIEW: 'REVIEWS',
  REVIEW_REQUEST: 'REVIEWS',
  REVIEW_RESPONSE: 'REVIEWS',
  REVIEW_REPORTED: 'REVIEWS',
  REVIEW_MODERATED: 'REVIEWS',
  REVIEW_RATING_CHANGED: 'REVIEWS',
  VERIFICATION_UPDATED: 'TRUST',
  VERIFICATION_EXPIRING: 'TRUST',
  VERIFICATION_ADDITIONAL_INFO_REQUIRED: 'TRUST',
  VERIFICATION_PENDING_REMINDER: 'TRUST',
  SERVICE_LISTING_APPROVED: 'TRUST',
  SERVICE_LISTING_REJECTED: 'TRUST',
  FRAUD_REPORT_SUBMITTED: 'TRUST',
  FRAUD_REPORT_UPDATE: 'TRUST',
  ACCOUNT_RESTRICTED: 'TRUST',
  ACCOUNT_RESTRICTION_LIFTED: 'TRUST',
  TRUST_ALERT: 'TRUST',
  SUBSCRIPTION_EXPIRING: 'SUBSCRIPTION',
  SUBSCRIPTION_EXPIRED: 'SUBSCRIPTION',
  SUBSCRIPTION_STARTED: 'SUBSCRIPTION',
  SUBSCRIPTION_RENEWED: 'SUBSCRIPTION',
  SUBSCRIPTION_PAYMENT_FAILED: 'SUBSCRIPTION',
  PAYMENT_INITIATED: 'PAYMENTS',
  PAYMENT_PENDING: 'PAYMENTS',
  PAYMENT_SUCCEEDED: 'PAYMENTS',
  PAYMENT_FAILED: 'PAYMENTS',
  REFUND_INITIATED: 'PAYMENTS',
  REFUND_COMPLETED: 'PAYMENTS',
  FAVORITE_PROVIDER_AVAILABLE: 'DISCOVERY',
  FAVORITE_PROVIDER_UPDATE: 'DISCOVERY',
  NEW_PROVIDER_MATCH: 'DISCOVERY',
  SERVICE_DISCOVERY_SUMMARY: 'DISCOVERY',
  PROVIDER_PERFORMANCE_SUMMARY: 'DISCOVERY',
  ENGAGEMENT_REENGAGEMENT: 'DISCOVERY',
  SERVICE_INFORMATION_REMINDER: 'ACCOUNT',
  ACCOUNT_WELCOME: 'ACCOUNT',
  ACCOUNT_VERIFIED: 'ACCOUNT',
  ACCOUNT_UPDATED: 'ACCOUNT',
  PHONE_VERIFIED: 'ACCOUNT',
  PROFILE_INCOMPLETE_REMINDER: 'ACCOUNT',
  PHONE_VERIFICATION_REMINDER: 'ACCOUNT',
  SERVICE_REQUEST_SUBMITTED: 'QUOTES',
  SERVICE_REQUEST_PENDING_REMINDER: 'QUOTES',
  PASSWORD_CHANGED: 'SECURITY',
  PASSWORD_RESET_REQUESTED: 'SECURITY',
  NEW_LOGIN: 'SECURITY',
  SECURITY_ALERT: 'SECURITY',
  SYSTEM_ANNOUNCEMENT: 'SYSTEM',
  MAINTENANCE_SCHEDULED: 'SYSTEM',
  POLICY_UPDATE: 'SYSTEM',
  FEATURE_AVAILABLE: 'SYSTEM',
};

export const CATEGORY_LABELS: Record<NotificationCategory, { label: string; description: string }> = {
  QUOTES: { label: 'Requests & quotes', description: 'New quotes received and updates to ones you sent' },
  MESSAGES: { label: 'Messages', description: 'When a provider or client replies to you' },
  BOOKINGS: { label: 'Bookings', description: 'Confirmations, changes, and upcoming-booking reminders' },
  REVIEWS: { label: 'Reviews', description: 'New reviews, responses, and moderation updates' },
  TRUST: { label: 'Verification & trust', description: 'Verification, fraud, and account restriction updates' },
  SUBSCRIPTION: { label: 'Subscription', description: 'Plan, renewal, and billing reminders' },
  DISCOVERY: { label: 'Discovery', description: 'Favorite providers becoming available, matches for saved searches' },
  PAYMENTS: { label: 'Payments', description: 'Payment and refund status changes' },
  ACCOUNT: { label: 'Account', description: 'Welcome, profile, and contact verification updates' },
  SECURITY: { label: 'Security', description: 'Password, login, and account security alerts' },
  SYSTEM: { label: 'System', description: 'Product announcements, maintenance, and policy updates' },
};

export const DEFAULT_PREFERENCE = { inApp: true, push: true, email: false, sms: false, whatsapp: false } as const;

export const MANDATORY_NOTIFICATION_TYPES: ReadonlySet<NotificationType> = new Set<NotificationType>([
  'ACCOUNT_RESTRICTED',
  'ACCOUNT_RESTRICTION_LIFTED',
  'PASSWORD_CHANGED',
  'PASSWORD_RESET_REQUESTED',
  'NEW_LOGIN',
  'SECURITY_ALERT',
  'PAYMENT_FAILED',
  'SUBSCRIPTION_PAYMENT_FAILED',
  'VERIFICATION_ADDITIONAL_INFO_REQUIRED',
    'BOOKING_CREATED',
    'BOOKING_COMPLETED',
    'BOOKING_CANCELLED',
    'BOOKING_RESCHEDULED',
    'BOOKING_STARTED',
]);

const CRITICAL_TYPES: ReadonlySet<NotificationType> = new Set<NotificationType>([
  ...MANDATORY_NOTIFICATION_TYPES,
  'TRUST_ALERT',
  'FRAUD_REPORT_UPDATE',
]);

const HIGH_TYPES: ReadonlySet<NotificationType> = new Set<NotificationType>([
  'JOB_PASSED_ON',
  'JOB_PASSED_ON_UPDATE',
  'NEW_MESSAGE',
  'MESSAGE_UNREAD_REMINDER',
  'NEW_QUOTE',
  'QUOTE_ACCEPTED',
  'QUOTE_REJECTED',
  'BOOKING_CREATED',
  'BOOKING_UPDATED',
  'BOOKING_REMINDER',
  'BOOKING_PENDING_RESPONSE_REMINDER',
  'BOOKING_CANCELLED',
  'BOOKING_RESCHEDULED',
  'BOOKING_STARTED',
  'REVIEW_REQUEST',
  'SERVICE_REQUEST_PENDING_REMINDER',
  'PAYMENT_SUCCEEDED',
  'REFUND_COMPLETED',
  'DISPUTE_OPENED',
  'DISPUTE_RESPONSE',
  'DISPUTE_UNDER_REVIEW',
  'DISPUTE_RESOLVED',
  'VERIFICATION_UPDATED',
  'VERIFICATION_EXPIRING',
  'VERIFICATION_PENDING_REMINDER',
]);

const LOW_TYPES: ReadonlySet<NotificationType> = new Set<NotificationType>([
  'FAVORITE_PROVIDER_AVAILABLE',
  'NEW_PROVIDER_MATCH',
  'SERVICE_DISCOVERY_SUMMARY',
  'PROVIDER_PERFORMANCE_SUMMARY',
  'ENGAGEMENT_REENGAGEMENT',
  'SYSTEM_ANNOUNCEMENT',
  'MAINTENANCE_SCHEDULED',
  'POLICY_UPDATE',
  'FEATURE_AVAILABLE',
  'SUBSCRIPTION_EXPIRING',
  'SUBSCRIPTION_EXPIRED',
  'PROFILE_INCOMPLETE_REMINDER',
  'PHONE_VERIFICATION_REMINDER',
]);

export function priorityForType(type: NotificationType): NotificationPriority {
  if (CRITICAL_TYPES.has(type)) return 'critical';
  if (HIGH_TYPES.has(type)) return 'high';
  if (LOW_TYPES.has(type)) return 'low';
  return 'normal';
}

export function isMandatoryNotification(type: NotificationType): boolean {
  return MANDATORY_NOTIFICATION_TYPES.has(type);
}
