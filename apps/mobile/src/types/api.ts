import type { PortfolioProject } from '@/src/utils/portfolio';
export type UserRole = 'CLIENT' | 'PROVIDER' | 'ADMIN';
export type UserStatus = 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED' | 'PENDING_VERIFICATION';
export type ProviderType = 'INDIVIDUAL' | 'TEAM' | 'BUSINESS' | 'AGENCY';
export type WorkspaceRole = 'OWNER' | 'MANAGER' | 'MEMBER';
export type VerificationStatus =
  | 'UNVERIFIED'
  | 'PENDING'
  | 'VERIFIED'
  | 'REJECTED'
  | 'SUSPENDED'
  | 'EXPIRED';
export type ServiceRequestStatus =
  | 'OPEN'
  | 'QUOTED'
  | 'NEGOTIATING'
  | 'ACCEPTED'
  | 'BOOKED'
  | 'CANCELLED'
  | 'EXPIRED';
export type QuoteStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED' | 'CANCELLED';
export type PricingMode = 'FIXED' | 'STARTING_FROM' | 'DISCUSS';
export type MessageKind = 'TEXT' | 'PRICE_OFFER' | 'PRICE_AGREEMENT' | 'BOOKING_CONFIRMED';
export type BookingStatus =
  | 'REQUESTED'
  | 'QUOTED'
  | 'NEGOTIATING'
  | 'ACCEPTED'
  | 'CONFIRMED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED';
export type AvailabilityStatus = 'AVAILABLE' | 'BUSY' | 'UNAVAILABLE';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  csrfToken?: string;
}

export interface AuthUser {
  id: string;
  email: string;
  phone?: string | null;
  firstName: string;
  lastName: string;
  avatarUrl?: string | null;
  role: UserRole;
  status: UserStatus;
  emailVerified: boolean;
  phoneVerified: boolean;
  locale: string;
  // Sign-in method summary. Optional so an older API/cached payload still parses.
  googleLinked?: boolean;
  googleEmail?: string | null;
  hasPassword?: boolean;
}

export interface WorkspaceSummary {
  id: string;
  name: string;
  slug: string;
  type: ProviderType;
  status: string;
  role?: WorkspaceRole;
  membershipStatus?: string;
}

export interface AvailabilitySummary {
  paused: boolean;
  availableToday: boolean;
  availableTomorrow: boolean;
  nextAvailableDate: string | null;
  /** False when the provider never said when they work: the client has to ask. */
  hoursShared: boolean;
  todayHours?: string | null;
}

export interface ProviderSearchItem {
  /** Up to three services this provider offers (search results only). */
  serviceNames?: string[];
  id: string;
  businessName: string;
  avatarUrl: string | null;
  description?: string | null;
  bio?: string | null;
  rating: number;
  reviewCount: number;
  verifiedReviewCount?: number;
  verificationStatus: VerificationStatus;
  // Granted by an administrator and independent of `verificationStatus`.
  adminVerified?: boolean;
  availabilityStatus: AvailabilityStatus;
  availability?: AvailabilitySummary | null;
  yearsOfExperience: number;
  distanceKm: number | null;
  servesArea?: boolean | null;
  startingPrice: number | null;
  currency: string;
  latitude: number | null;
  longitude: number | null;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  parentId?: string | null;
  icon?: string | null;
  isActive: boolean;
  parent?: Category | null;
  children?: Category[];
}

export interface ServiceItem {
  id: string;
  categoryId: string;
  name: string;
  slug: string;
  description?: string | null;
  isActive: boolean;
}

export interface ApiErrorBody {
  statusCode?: number;
  message?: string | string[];
  error?: string;
  requestId?: string;
  path?: string;
  timestamp?: string;
}

export interface ServiceWithCategory extends ServiceItem {
  category?: Category | null;
  providerCount?: number;
  startingPrice?: number | null;
  currency?: string | null;
  basePrice?: number | null;
  durationMinutes?: number | null;
}

export interface ProviderExperience {
  id: string;
  title?: string | null;
  company?: string | null;
  description?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  isCurrent?: boolean;
  position?: number | null;
}

export interface ProviderEducation {
  id: string;
  school?: string | null;
  degree?: string | null;
  fieldOfStudy?: string | null;
  description?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  isCurrent?: boolean;
  position?: number | null;
}

export interface ReviewSummary {
  total: number;
  average: number | null;
  distribution?: Record<string, number>;
  verifiedCount?: number;
  withPhotosCount?: number;
  subratings?: Record<string, number | null>;
}

export interface ProviderDetail extends ProviderSearchItem {
  businessName: string;
  logoUrl?: string | null;
  website?: string | null;
  city?: string | null;
  addressLine?: string | null;
  yearsOfExperience: number;
  serviceRadiusKm?: number | null;
  completedJobCount?: number;
  responseRateSummary?: { percentage: number; answeredRequests: number; totalRequests: number } | null;
  reputationMetrics?: Record<string, unknown>;
  serviceOfferings?: OfferingItem[];
  services?: OfferingItem[];
  experiences?: ProviderExperience[];
  educations?: ProviderEducation[];
  portfolios?: PortfolioProject[];
  reviews?: ReviewItem[];
  reviewSummary?: ReviewSummary | null;
  serviceAreas?: Array<{ id: string; label: string; latitude: number; longitude: number; radiusKm: number }>;
  location?: { label?: string | null; city?: string | null; addressLine?: string | null; latitude: number; longitude: number } | null;
  availability?: AvailabilitySummary | null;
  servesQueriedLocation?: boolean | null;
  score?: number;
  businessVerified?: boolean;
  providerType?: ProviderType | null;
  onboardingStep?: ProviderOnboardingStep | null;
  onboardingCompletedAt?: string | null;
  verificationStatus: VerificationStatus;
  subscriptionStatus?: SubscriptionStatus | null;
}

export type ProviderOnboardingStep = 'TYPE_SELECTION' | 'PROFILE_DETAILS' | 'SERVICES_SETUP' | 'VERIFICATION' | 'COMPLETED';
export type SubscriptionStatus = 'INACTIVE' | 'TRIALING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELLED';

/** The permit for one type of work that needs one, e.g. electrical. */
export interface ProviderLicence {
  category: string;
  status: 'MISSING' | 'WAITING' | 'VALID' | 'EXPIRED' | 'REJECTED' | 'SUSPENDED';
  /** Clients may see this work now. */
  allowed: boolean;
  canSend: boolean;
  note: string | null;
  expiresAt: string | null;
  dueAt: string | null;
}

export interface ProviderOnboarding {
  licences?: ProviderLicence[];
  review?: { status: 'WAITING' | 'REJECTED'; note: string | null; sentAt: string | null } | null;
  providerType?: ProviderType | null;
  onboardingStep?: ProviderOnboardingStep | null;
  onboardingCompletedAt?: string | null;
  businessName?: string | null;
  description?: string | null;
  bio?: string | null;
  phone?: string | null;
  registrationNumber?: string | null;
  representativeName?: string | null;
  teamSize?: number | null;
  logoUrl?: string | null;
  location?: ProviderDetail['location'];
  hasActiveOffering?: boolean;
  teamMembers?: Array<{ id: string; name?: string | null; email?: string | null; phone?: string | null; role?: string | null }>;
  accountPhone?: string | null;
  accountEmail?: string | null;
  accountAvatarUrl?: string | null;
}

export interface ReviewItem {
  id: string;
  rating: number;
  comment?: string | null;
  createdAt: string;
  qualityRating?: number | null;
  communicationRating?: number | null;
  professionalismRating?: number | null;
  valueRating?: number | null;
  reviewer: { name: string; avatarUrl: string | null };
  response?: { text: string; createdAt: string } | null;
  photos?: Array<{ url?: string; storageKey?: string }>;
  isVerified?: boolean;
  images?: Array<{ url?: string; storageKey?: string }>;
  providerResponse?: { text: string; createdAt: string } | null;
  verifiedBooking?: boolean;
  respondedAt?: string | null;
  status?: string;
  providerId?: string | null;
  bookingId?: string | null;
}

/** An offer the signed-in client can still answer. */
export interface OpenOffer {
  id: string;
  requestId: string;
  requestTitle: string;
  providerName: string;
  currency: string;
  estimatedDuration: string | null;
  description: string | null;
  includedItems: string[];
  excludedItems: string[];
  /** Whose turn it is: the server works it out from the latest price proposal. */
  state: 'NEW' | 'CHANGED' | 'ASKED' | 'AGREED' | 'KEPT';
  /** What the client pays by accepting now. */
  price: number;
  proposedDate: string | null;
  askedPrice: number | null;
  /** The provider's changed price, to pass along when accepting it. */
  revisionId: string | null;
}

export interface QuoteItem {
  id: string;
  requestId: string;
  providerId: string;
  price: number;
  currency?: string;
  status: QuoteStatus;
  description?: string | null;
  estimatedDuration?: string | number | null;
  proposedDate?: string | null;
  materials?: string | null;
  includedItems?: string[];
  excludedItems?: string[];
  expiresAt?: string | null;
  createdAt: string;
  attachments?: Array<{ storageKey: string; fileName?: string; url?: string }>;
  provider?: {
    id: string;
    businessName?: string;
    avatarUrl?: string | null;
    logoUrl?: string | null;
    user?: { avatarUrl?: string | null } | null;
    rating?: number;
    reviewCount?: number;
  } | null;
  revisions?: QuoteRevision[];
}

export interface QuoteRevision {
  id: string;
  quoteId: string;
  price: number;
  message?: string | null;
  proposedDate?: string | null;
  estimatedDuration?: string | null;
  status: string;
  proposedBy?: 'CLIENT' | 'PROVIDER' | string;
  createdAt: string;
}

export interface PriceQuoteDetail {
  providerId?: string;
  id: string;
  price: number;
  currency?: string | null;
  description?: string | null;
  estimatedDuration?: string | number | null;
  proposedDate?: string | null;
  place?: string | null;
  expiresAt?: string | null;
  revisions?: PriceQuoteRevisionDetail[];
  status: QuoteStatus | string;
}

export interface PriceQuoteRevisionDetail {
  id: string;
  price: number;
  message?: string | null;
  estimatedDuration?: string | number | null;
  proposedDate?: string | null;
  status: string;
  proposedBy?: 'CLIENT' | 'PROVIDER' | string;
}

export interface PriceAgreement {
  id: string;
  finalPrice: number;
  currency?: string | null;
  conditions?: string | null;
  includedItems?: string[] | null;
  excludedItems?: string[] | null;
  serviceTitle?: string | null;
  requestTitle?: string | null;
  agreedAt?: string | null;
  status?: string | null;
}

export interface NegotiationSummary {
  request?: ServiceRequestItem | null;
  quotes?: PriceQuoteDetail[];
  viewerRole?: 'CLIENT' | 'PROVIDER';
  agreement?: PriceAgreement | null;
  booking?: BookingItem | null;
}

export interface ServiceRequestItem {
  id: string;
  clientId: string;
  serviceId: string;
  providerId?: string | null;
  isPublic: boolean;
  title: string;
  description: string;
  status: ServiceRequestStatus;
  preferredDate: string;
  preferredTime?: string | null;
  /** "I need someone now"; see needsNow. */
  urgent?: boolean;
  budgetMin?: number | null;
  budgetMax?: number | null;
  additionalNotes?: string | null;
  locationNote?: string | null;
  serviceOfferingId?: string | null;
  locationId?: string | null;
  images?: string[];
  attributeValues?: Record<string, unknown>;
  createdAt: string;
  updatedAt?: string;
  service?: { id: string; name: string } | null;
  provider?: { id: string; businessName?: string; avatarUrl?: string | null } | null;
  client?: { id: string; firstName?: string; lastName?: string; avatarUrl?: string | null } | null;
  quotes?: QuoteItem[];
  /** The chat about this request, when this person is part of it. */
  conversationId?: string | null;
  assignedTo?: { id: string; firstName?: string; lastName?: string } | null;
  assignedMembership?: { id: string; user?: { id: string; firstName?: string; lastName?: string } | null } | null;
  serviceOffering?: OfferingItem | null;
  location?: { id: string; label?: string | null; city?: string | null } | null;
  attributeSnapshots?: Array<{
    id?: string;
    name?: string;
    label?: string;
    value?: unknown;
    attributeName?: string;
    attributeValue?: unknown;
    displayValue?: unknown;
  }>;
  booking?: BookingItem | null;
}

export interface BookingStatusEvent {
  fromStatus?: BookingStatus | null;
  toStatus: BookingStatus;
  note?: string | null;
  createdAt: string;
  changedBy?: string | null;
}

export interface BookingItem {
  id: string;
  requestId: string;
  serviceRequestId?: string;
  quoteId: string;
  clientId: string;
  providerId: string;
  status: BookingStatus;
  agreedPrice: number;
  currency?: string;
  /** Not booked here before the work. */
  confirmedLater?: boolean;
  /** The latest regular booking of these two for this work. */
  regular?: {
    id: string;
    every: 'WEEK' | 'TWO_WEEKS' | 'MONTH';
    status: 'ASKED' | 'ACTIVE' | 'DECLINED' | 'ENDED';
    nextAt: string;
    nextBookingId?: string | null;
    price: string | number;
    currency?: string;
  } | null;
  /** Null when the client can still give stars; only in the client's own list. */
  review?: { id: string } | null;
  completedAt?: string | null;
  scheduledAt?: string | null;
  onTheWayAt?: string | null;
  arriveBy?: string | null;
  arrivedAt?: string | null;
  note?: string | null;
  paymentArrangementNote?: string | null;
  agreement?: PriceAgreement | null;
  statusHistory?: BookingStatusEvent[];
  assignedMembership?: { id: string; user?: { id: string; firstName?: string; lastName?: string } | null } | null;
  createdAt: string;
  request?: { id: string; title: string } | null;
  serviceRequest?: {
    id: string;
    title: string;
    description?: string | null;
    serviceId?: string | null;
    serviceOfferingId?: string | null;
    preferredDate?: string | null;
    preferredTime?: string | null;
    locationNote?: string | null;
  } | null;
  provider?: { id: string; businessName?: string; avatarUrl?: string | null } | null;
  client?: { id: string; firstName?: string; lastName?: string; avatarUrl?: string | null } | null;
  viewerRole?: 'CLIENT' | 'PROVIDER';
  contact?: { phone?: string | null; email?: string | null } | null;
  quote?: { place?: string | null } | null;
}

export interface ConversationItem {
  id: string;
  providerId?: string | null;
  clientId?: string | null;
  serviceRequestId?: string | null;
  createdAt: string;
  updatedAt: string;
  participants?: Array<{
    id: string;
    firstName?: string;
    lastName?: string;
    avatarUrl?: string | null;
    role?: string;
    lastReadAt?: string | null;
  }>;
  lastMessage?: ChatMessage | null;
  serviceRequest?: { id: string; title: string; status?: string } | null;
  provider?: { id: string; businessName?: string; avatarUrl?: string | null } | null;
  unreadCount?: number;
  /** Only present once the two sides have an accepted booking. */
  contactPhone?: string | null;
  /** "Did you hire this provider?", when this person has something to answer or wait for. */
  hire?: HireQuestion | null;
}

export interface HireQuestion {
  step: 'ASK' | 'WAIT' | 'CONFIRM';
  price?: string | number | null;
  currency?: string;
  doneOn?: string | null;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  body?: string | null;
  kind?: MessageKind | string;
  quote?: PriceQuoteDetail | null;
  quoteRevision?: PriceQuoteRevisionDetail | null;
  agreement?: PriceAgreement | null;
  createdAt: string;
  readAt?: string | null;
  updatedAt?: string;
  clientMessageId?: string | null;
  editedAt?: string | null;
  deletedAt?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  locationLabel?: string | null;
  replyTo?: ChatMessage | null;
  reactions?: Array<{ userId: string; emoji: string }>;
  sender?: { id: string; firstName?: string; lastName?: string; avatarUrl?: string | null };
  attachments?: Array<{
    storageKey: string;
    url?: string;
    mimeType?: string;
    fileName?: string;
    sizeBytes?: number;
    durationMs?: number | null;
  }>;
}

export interface OfferingImage {
  id: string;
  url: string;
  storageKey?: string;
  position?: number;
}

export interface OfferingProviderSummary {
  id: string;
  businessName?: string | null;
  logoUrl?: string | null;
  verificationStatus?: VerificationStatus | null;
  adminVerified?: boolean;
  availabilityStatus?: AvailabilityStatus | null;
  rating?: number | null;
  reviewCount?: number | null;
  location?: { city?: string | null } | null;
  user?: { avatarUrl?: string | null } | null;
}

export interface OfferingItem {
  id: string;
  /** Saved but hidden: we check this kind of work first. */
  awaitingApproval?: boolean;
  /** Hidden until a permit is sent. */
  needsPermit?: boolean;
  providerId?: string;
  provider?: OfferingProviderSummary | null;
  serviceId: string;
  title?: string | null;
  description?: string | null;
  basePrice?: number | null;
  currency?: string | null;
  priceType?: string;
  pricingMode?: PricingMode | string | null;
  duration?: string | number | null;
  availabilityNote?: string | null;
  isActive: boolean;
  images?: OfferingImage[];
  attributeValues?: Record<string, unknown> | Array<Record<string, unknown>>;
  service?: { id: string; name: string; slug?: string; category?: { id: string; name: string } | null } | null;
}

export interface WorkspaceDetails extends WorkspaceSummary {
  provider?: { id: string; businessName?: string; logoUrl?: string | null; verificationStatus?: VerificationStatus };
  permissions?: string[];
  role?: WorkspaceRole;
  invitations?: unknown[];
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body?: string | null;
  data?: Record<string, unknown> | null;
  readAt?: string | null;
  archivedAt?: string | null;
  actionUrl?: string | null;
  actionLabel?: string | null;
  actions?: { id: string; label: string; href: string }[];
  createdAt: string;
}

export interface NotificationPreference {
  category: string;
  label?: string;
  description?: string;
  inApp: boolean;
  push: boolean;
  email: boolean;
  sms?: boolean;
  whatsapp?: boolean;
  smsAvailable?: boolean;
  whatsappAvailable?: boolean;
}

export interface NotificationSettings {
  locale: string;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  notificationTimezone: string;
  /** New jobs by WhatsApp or SMS, for providers. */
  jobPhoneAlerts?: boolean;
  jobPhoneAvailable?: boolean;
}

export interface SelectedLocation {
  label: string;
  latitude: number;
  longitude: number;
  city?: string;
  addressLine?: string;
}
