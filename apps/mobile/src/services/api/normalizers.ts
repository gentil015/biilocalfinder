import type {
  AvailabilitySummary,
  BookingItem,
  OfferingItem,
  ProviderDetail,
  ReviewItem,
  ReviewSummary,
  ServiceRequestItem,
  PriceAgreement,
} from '@/src/types/api';

type Loose = any;

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null;
}

export function normalizeAvailability(value: unknown): AvailabilitySummary | null {
  if (!value || typeof value !== 'object') return null;
  const source = value as Loose;
  return {
    paused: source.paused === true,
    availableToday: source.availableToday === true,
    availableTomorrow: source.availableTomorrow === true,
    nextAvailableDate: text(source.nextAvailableDate),
    hoursShared: source.hoursShared !== false,
    todayHours: source.todayHours?.startTime ? `${source.todayHours.startTime}–${source.todayHours.endTime}` : text(source.todayHours),
  };
}

export function normalizeAgreement(value: unknown): PriceAgreement | null {
  if (!value || typeof value !== 'object') return null;
  const source = value as Loose;
  if (source.finalPrice === undefined && source.agreedPrice === undefined) return null;
  return {
    ...source,
    id: String(source.id ?? ''),
    finalPrice: Number(source.finalPrice ?? source.agreedPrice),
    currency: text(source.currency),
    conditions: text(source.conditions),
    includedItems: Array.isArray(source.includedItems) ? source.includedItems : [],
    excludedItems: Array.isArray(source.excludedItems) ? source.excludedItems : [],
    serviceTitle: text(source.serviceTitle),
    requestTitle: text(source.requestTitle),
    agreedAt: text(source.agreedAt),
  };
}

export function normalizeReview(value: Loose): ReviewItem {
  const clientUser = value.client?.user ?? {};
  const reviewerName =
    text(value.reviewer?.name) ??
    ([clientUser.firstName, clientUser.lastName].filter(Boolean).join(' ') || text(value.client?.name)) ??
    'Client';
  const response = value.response ?? value.providerResponse ?? null;
  return {
    ...value,
    rating: Number(value.rating) || 0,
    comment: text(value.comment),
    createdAt: value.createdAt ?? new Date().toISOString(),
    reviewer: {
      name: reviewerName,
      avatarUrl: text(clientUser.avatarUrl) ?? text(value.reviewer?.avatarUrl),
    },
    response: response ? { text: text(response.text) ?? '', createdAt: response.createdAt ?? value.respondedAt ?? value.createdAt } : null,
    photos: (value.photos ?? value.images ?? []).map((photo: Loose) => ({
      url: text(photo.url),
      storageKey: text(photo.storageKey),
    })),
    isVerified: value.isVerified ?? value.verifiedBooking === true,
  };
}

export function normalizeOffering(value: Loose): OfferingItem {
  return {
    ...value,
    id: String(value.id),
    serviceId: String(value.serviceId ?? value.service?.id ?? ''),
    title: text(value.title) ?? text(value.service?.name),
    description: text(value.description),
    basePrice: value.basePrice === null || value.basePrice === undefined ? null : Number(value.basePrice),
    priceType: text(value.priceType),
    pricingMode: value.pricingMode ?? null,
    duration: value.duration ?? null,
    isActive: value.isActive !== false,
    attributeValues: value.attributeValues && typeof value.attributeValues === 'object' ? value.attributeValues : {},
    service: value.service
      ? {
          id: String(value.service.id),
          name: String(value.service.name ?? ''),
          category: value.service.category
            ? { id: String(value.service.category.id), name: String(value.service.category.name ?? '') }
            : null,
        }
      : null,
  };
}

export function normalizeReviewSummary(value: unknown): ReviewSummary | null {
  if (!value || typeof value !== 'object') return null;
  const source = value as Loose;
  return {
    total: Number(source.total ?? source.count ?? 0),
    average: source.average === null || source.average === undefined ? null : Number(source.average),
    distribution: source.distribution && typeof source.distribution === 'object' ? source.distribution : {},
    verifiedCount: Number(source.verifiedCount ?? 0),
    withPhotosCount: Number(source.withPhotosCount ?? 0),
    subratings: source.subratings && typeof source.subratings === 'object' ? source.subratings : {},
  };
}

export function normalizeProvider(value: Loose): ProviderDetail {
  const offerings = (value.serviceOfferings ?? value.services ?? []) as Loose[];
  const priced = offerings
    .filter((offering) => Number(offering.basePrice) > 0)
    .sort((a, b) => Number(a.basePrice) - Number(b.basePrice))[0];
  return {
    ...value,
    // Search sends these two ready; the list of followed providers sends only the services.
    startingPrice: value.startingPrice === undefined && priced ? Number(priced.basePrice) : value.startingPrice,
    currency: value.currency ?? priced?.currency,
    serviceNames: value.serviceNames ?? offerings.map((offering) => text(offering.service?.name)).filter(Boolean),
    // Some answers carry it as text.
    rating: Number(value.rating) || 0,
    avatarUrl: text(value.avatarUrl) ?? text(value.user?.avatarUrl),
    serviceOfferings: offerings.map(normalizeOffering),
    services: offerings.map(normalizeOffering),
    reviews: (value.reviews ?? []).map((review: Loose) => normalizeReview(review)),
    reviewSummary: normalizeReviewSummary(value.reviewSummary),
    availability: normalizeAvailability(value.availability),
    logoUrl: text(value.logoUrl),
    serviceRadiusKm: value.serviceRadiusKm === undefined || value.serviceRadiusKm === null ? null : Number(value.serviceRadiusKm),
  };
}

/** The API nests a client's name under `user`; screens read it from the client. */
function normalizeClient(client: Loose) {
  if (!client || typeof client !== 'object') return null;
  return {
    ...client,
    firstName: text(client.firstName) ?? text(client.user?.firstName) ?? undefined,
    lastName: text(client.lastName) ?? text(client.user?.lastName) ?? undefined,
    avatarUrl: text(client.avatarUrl) ?? text(client.user?.avatarUrl),
  };
}

export function normalizeBooking(value: Loose): BookingItem {
  const requestId = text(value.requestId) ?? text(value.serviceRequestId) ?? '';
  return {
    ...value,
    requestId,
    serviceRequestId: text(value.serviceRequestId) ?? requestId,
    client: normalizeClient(value.client),
    request: value.request ?? value.serviceRequest ?? null,
    serviceRequest: value.serviceRequest ?? value.request ?? null,
    note: text(value.note) ?? text(value.paymentArrangementNote),
    paymentArrangementNote: text(value.paymentArrangementNote),
    agreement: normalizeAgreement(value.agreement),
    statusHistory: Array.isArray(value.statusHistory) ? value.statusHistory : [],
  };
}

export function normalizeServiceRequest(value: Loose): ServiceRequestItem {
  const assignedTo = value.assignedTo ?? value.assignedMembership?.user ?? null;
  const attributeSnapshots = Array.isArray(value.attributeSnapshots)
    ? value.attributeSnapshots.map((snapshot: Loose) => {
        const label = text(snapshot.label) ?? text(snapshot.name) ?? text(snapshot.attributeName);
        const attributeName = text(snapshot.attributeName) ?? text(snapshot.name) ?? text(snapshot.label);
        const rawValue = snapshot.value ?? snapshot.attributeValue ?? snapshot.displayValue;
        return {
          ...snapshot,
          id: text(snapshot.id) ?? undefined,
          label: label ?? 'Detail',
          name: label ?? 'Detail',
          attributeName: attributeName ?? 'Detail',
          value: rawValue,
          attributeValue: rawValue,
        };
      })
    : [];
  return {
    ...value,
    client: normalizeClient(value.client),
    assignedTo,
    assignedMembership: value.assignedMembership ?? null,
    serviceOffering: value.serviceOffering ? normalizeOffering(value.serviceOffering) : null,
    locationNote: text(value.locationNote),
    attributeSnapshots,
    booking: value.booking ? normalizeBooking(value.booking) : null,
  };
}
