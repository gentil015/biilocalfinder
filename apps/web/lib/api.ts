import type { IdeaList } from '@/components/idea-photos';
import type { AccountContact } from './account-contact';
import { prepareImageForUpload } from './image-compression';
import type { PortfolioMedia, PortfolioProject, PortfolioStyles } from './portfolio';

const PRODUCTION_API_URL = 'https://api.biilocalfinder.com';

// Server components run without `window`, so a client-only fallback sent their
// fetches to http://localhost:4000 in production — which made every
// server-rendered provider profile 404. Apply the production fallback on the
// server too (an explicitly configured NEXT_PUBLIC_API_URL always wins).
export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === 'production' ? PRODUCTION_API_URL : 'http://localhost:4000');

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
    public data?: unknown,
  ) {
    super(message);
  }
}

// Vercel Functions reject request bodies over ~4.5MB before they reach Nest,
// and that 413 response has no CORS headers — so the browser reports it as a
// network failure. Local and VPS deployments have no such cap.
const SERVERLESS_FORM_LIMIT_BYTES = /\.vercel\.app|\/\/api\.biilocalfinder\.com/.test(API_URL) ? 4 * 1024 * 1024 : null;

async function prepareFormData(form: FormData): Promise<void> {
  if (typeof document === 'undefined') return;

  // Rebuild the form so large images can be replaced with compressed versions
  // while preserving every field and repeated file key.
  const entries = Array.from(form.entries());
  for (const [key] of entries) form.delete(key);
  for (const [key, value] of entries) {
    if (typeof File !== 'undefined' && value instanceof File) {
      const prepared = await prepareImageForUpload(value);
      form.append(key, prepared, prepared.name);
    } else {
      form.append(key, value);
    }
  }

  if (SERVERLESS_FORM_LIMIT_BYTES) {
    let total = 0;
    for (const [, value] of form.entries()) {
      total +=
        typeof File !== 'undefined' && value instanceof File
          ? value.size
          : new Blob([value as string]).size;
    }
    if (total > SERVERLESS_FORM_LIMIT_BYTES) {
      throw new ApiError(
        `That file is too large for this server (max ${Math.floor(SERVERLESS_FORM_LIMIT_BYTES / (1024 * 1024))} MB).`,
        413,
      );
    }
  }
}

const SESSION_HINT_KEY = 'bii_session';
const CSRF_TOKEN_KEY = 'bii_csrf';
/** Jobs that can be read without internet; see lib/offline-jobs.ts. */
export const OFFLINE_JOBS_KEY = 'bii-offline-jobs';
const WORKSPACE_ID_KEY = 'bii_workspace';
const WORKSPACE_ROLE_KEY = 'bii_workspace_role';

// Actual credentials live in HttpOnly cookies set by the API. This flag is
// only a client-side hint so the UI can render the signed-in shell without a
// blocking round-trip; authorization is always decided by the cookie.
export function isLoggedIn(): boolean {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem(SESSION_HINT_KEY) === '1';
}

export function getSessionHint(): boolean {
  return isLoggedIn();
}

export function getActiveWorkspaceId(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(WORKSPACE_ID_KEY);
}

export function getActiveWorkspaceRole(): WorkspaceMemberRole | null {
  if (typeof window === 'undefined') return null;
  const role = localStorage.getItem(WORKSPACE_ROLE_KEY);
  return role === 'OWNER' || role === 'MANAGER' || role === 'MEMBER' ? role : null;
}

export function setActiveWorkspace(workspaceId: string, role?: WorkspaceMemberRole) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(WORKSPACE_ID_KEY, workspaceId);
  if (role) localStorage.setItem(WORKSPACE_ROLE_KEY, role);
}

export function clearActiveWorkspace() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(WORKSPACE_ID_KEY);
  localStorage.removeItem(WORKSPACE_ROLE_KEY);
}

function getCsrfToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(CSRF_TOKEN_KEY);
}

async function ensureCsrfToken(): Promise<string | null> {
  const existing = getCsrfToken();
  if (existing) return existing;
  if (typeof window === 'undefined') return null;
  try {
    const res = await fetch(`${API_URL}/api/auth/csrf`, {
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { csrfToken?: string };
    if (data?.csrfToken) {
      localStorage.setItem(CSRF_TOKEN_KEY, data.csrfToken);
      return data.csrfToken;
    }
  } catch {
    // Network failure just means no CSRF header; the API will reject an
    // unsafe cookie-authenticated request with a clear 403.
  }
  return null;
}

export function setSession(session: AuthTokens) {
  if (typeof window === 'undefined') return;
  if (session.csrfToken) localStorage.setItem(CSRF_TOKEN_KEY, session.csrfToken);
  localStorage.setItem(SESSION_HINT_KEY, '1');
}

// Kept for callers that used the old token-store API.
export function setTokens(tokens: AuthTokens) {
  setSession(tokens);
}

// The server clears the cookies on logout. Clear the local hint even if that
// request failed, so the UI cannot remain stuck in a signed-in shell.
export function clearTokens() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(SESSION_HINT_KEY);
  localStorage.removeItem(CSRF_TOKEN_KEY);
  localStorage.removeItem(OFFLINE_JOBS_KEY);
  clearActiveWorkspace();
}

// A single in-flight refresh shared by every 401 that lands while it runs,
// so a page firing several authenticated requests doesn't burn through the
// rotation chain (the API revokes each refresh token on use — see
// AuthService.refresh — and a second use of the same one would 401).
let refreshInFlight: Promise<AuthTokens> | null = null;

// The in-flight promise above only covers this tab. Two tabs waking up together
// would both present the same refresh cookie and the slower one would be signed
// out; queueing means the second tab refreshes with the cookie the first got.
function oneTabAtATime<T>(task: () => Promise<T>): Promise<T> {
  if (typeof navigator === 'undefined' || !navigator.locks) return task();
  return navigator.locks.request('bii.refresh', task) as Promise<T>;
}

async function refreshTokens(): Promise<AuthTokens> {
  if (!isLoggedIn()) throw new ApiError('Not authenticated', 401);
  if (!refreshInFlight) {
    refreshInFlight = oneTabAtATime(() => request<AuthTokens>('/auth/refresh', { method: 'POST' }))
      .then((tokens) => {
        setSession(tokens);
        return tokens;
      })
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

// Bounce a dead session to /login. Crucially, never reload when we are
// already on /login: the login form calls this path while resolving the new
// session, and a hard reload there wiped the form and any error message, so a
// failed sign-in looked like the button did nothing.
function redirectToLogin() {
  if (typeof window === 'undefined') return;
  const current = window.location.pathname + window.location.search;
  if (window.location.pathname === '/login') return;
  window.location.href = `/login${current ? `?next=${encodeURIComponent(current)}` : ''}`;
}

/** The server itself said that this sign-in is over. */
export const sessionEnded = (err: unknown) => err instanceof ApiError && (err.status === 401 || err.status === 403);

async function request<T>(path: string, init?: RequestInit, auth = false): Promise<T> {
  // FormData sets its own multipart boundary — never force JSON on it.
  const isFormData = typeof FormData !== 'undefined' && init?.body instanceof FormData;
  if (isFormData) await prepareFormData(init!.body as FormData);
  const method = (init?.method ?? 'GET').toUpperCase();
  const safeMethod = method === 'GET' || method === 'HEAD' || method === 'OPTIONS';
  const csrfExempt = /^\/auth\/(login|admin-code|register|password-reset\/request|password-reset\/confirm)$/.test(path);
  const csrfToken = !safeMethod && !csrfExempt ? await ensureCsrfToken() : null;

  const send = async (): Promise<Response> => {
    try {
      return await fetch(`${API_URL}/api${path}`, {
        ...init,
        // Send and receive the HttpOnly session cookies. This is also the only
        // credential transport now: no access/refresh token ever touches JS.
        credentials: 'include',
        // Always read live data. Without this, server components (e.g. the
        // public provider page) get Next's Data Cache, which can serve a
        // stale response — so a logo/profile change wouldn't show up.
        // A call opts in to the browser cache only for shared catalogue data.
        cache: init?.cache ?? 'no-store',
        headers: {
          ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
          ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
          ...(init?.headers ?? {}),
        },
      });
    } catch {
      // The browser reports DNS/connection/CORS/CSP failures as a bare
      // "Failed to fetch". Name the API origin so the problem is diagnosable.
      throw new ApiError(`Could not reach the server at ${API_URL}.`, 0);
    }
  };

  let res = await send();

  // Access tokens are short-lived (15m by default). On expiry, rotate once
  // and replay the original request rather than bouncing the user to /login.
  // Only retried for authenticated calls, and never for the refresh call
  // itself (that would recurse).
  if (auth && res.status === 401 && !path.startsWith('/auth/refresh')) {
    if (isLoggedIn()) {
      try {
        await refreshTokens();
        res = await send();
      } catch (err) {
        // A lost connection or a busy server does not end the session.
        if (!sessionEnded(err)) throw err;
        clearTokens();
        redirectToLogin();
      }
    } else {
      clearTokens();
      redirectToLogin();
    }
  }

  if (!res.ok) {
    if (res.status === 401 && auth) {
      redirectToLogin();
    }
    // Hosting platforms (e.g. Vercel Functions) reject oversized bodies before
    // the request reaches Nest, with a plain-text 413 rather than our JSON
    // error shape. Surface that clearly instead of "Something went wrong".
    if (res.status === 413) {
      throw new ApiError('That file is too large for the server. Try a smaller file.', 413);
    }
    const body = await res.json().catch(() => ({} as any));
    const message =
      typeof body.message === 'string'
        ? body.message
        : Array.isArray(body.message)
          ? body.message.join(', ')
          : 'Something went wrong';
    const code = typeof body.code === 'string' ? body.code : undefined;
    throw new ApiError(message, res.status, code, body);
  }

  // NestJS serialises a `null` return value (and any `void` handler) as an
  // empty body with a 2xx status — `GET /subscriptions/current` does exactly
  // that when the provider has no subscription. `Response.json()` throws on
  // an empty body, so read the text first and map empty → null.
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

// Authenticated convenience wrapper — attaches the active workspace header
// used by the API to resolve the actor's workspace role and provider scope.
export function authRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const workspaceId = getActiveWorkspaceId();
  if (!workspaceId) return request<T>(path, init, true);
  return request<T>(
    path,
    {
      ...init,
      headers: {
        'x-workspace-id': workspaceId,
        ...(init?.headers ?? {}),
      },
    },
    true,
  );
}

/** Saves a file made by the API (a PDF, a CSV) on this device. */
export async function downloadFile(path: string, fileName: string): Promise<void> {
  const workspaceId = getActiveWorkspaceId();
  const send = () =>
    fetch(`${API_URL}/api${path}`, {
      credentials: 'include',
      headers: workspaceId ? { 'x-workspace-id': workspaceId } : {},
      cache: 'no-store',
    });
  let res = await send();
  if (res.status === 401) {
    await refreshTokens();
    res = await send();
  }
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new ApiError(typeof body?.message === 'string' ? body.message : 'Could not download the file. Try again.', res.status);
  }
  const url = URL.createObjectURL(await res.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export interface AuthTokens {
  accessToken?: string;
  refreshToken?: string;
  csrfToken?: string;
}

export interface ProviderSearchItem {
  id: string;
  businessName: string;
  avatarUrl: string | null;
  description?: string | null;
  bio?: string | null;
  rating: number;
  reviewCount: number;
  verifiedReviewCount?: number;
  verificationStatus: string;
  businessVerified?: boolean;
  adminVerified?: boolean;
  availability?: {
    paused: boolean;
    availableToday: boolean;
    availableTomorrow: boolean;
    nextAvailableDate: string | null;
    nextAvailableLabel: string;
    hoursShared?: boolean;
  } | null;
  availabilityStatus: string;
  yearsOfExperience: number;
  distanceKm: number | null;
  servesArea?: boolean | null;
  startingPrice: number | null;
  /** Up to three services this provider offers. */
  serviceNames?: string[];
  currency: string;
  latitude: number | null;
  longitude: number | null;
}

/** A kind of work we have, for a search that found nobody. */
export interface SearchedTrade {
  slug: string;
  name: string;
  serviceId: string;
}

export interface ProviderSearchResponse {
  items: ProviderSearchItem[];
  total: number;
  page: number;
  limit: number;
  trades?: SearchedTrade[];
}

export interface GeocodeResult {
  label: string;
  latitude: number;
  longitude: number;
  city?: string;
  country?: string;
}

export const locationsApi = {
  /**
   * Public geocoding used by the homepage search. The API already exposes
   * `/locations/search`; this wrapper turns the free-text "where" field into
   * coordinates so it actually narrows results instead of being display-only.
   * Returns an empty list when nothing matches — callers must say so.
   */
  search: (query: string) =>
    request<GeocodeResult[]>(`/locations/search?q=${encodeURIComponent(query)}`),
};

export const searchApi = {
  // `attributes` is the one nested param: attribute filters travel as
  // attributes[slug]=value (see below); everything else is flat.
  providers: (params: Record<string, string | number | boolean | Record<string, string> | undefined>) => {    const qs = new URLSearchParams();
    if (!params.countryCode) params.countryCode = 'RW';
    Object.entries(params).forEach(([k, v]) => {
      // Nested attribute filters → attributes[slug]=value, the shape
      // SearchProvidersDto validates (Nest parses it back into an object).
      if (k === 'attributes' && v && typeof v === 'object') {
        Object.entries(v as Record<string, string>).forEach(([slug, val]) => qs.set(`attributes[${slug}]`, val));
        return;
      }
      if (v !== undefined && v !== '') qs.set(k, String(v));
    });
    return request<ProviderSearchResponse>(`/search/providers?${qs.toString()}`);
  },
};

export const adminCategoriesApi = {
  listFlat: () => request<any[]>('/categories?flat=true'),
  attributesForAdmin: (categoryId: string) => authRequest<any[]>(`/categories/${categoryId}/attributes/admin`),
  createAttribute: (categoryId: string, data: Record<string, unknown>) =>
    authRequest<any>(`/categories/${categoryId}/attributes`, { method: 'POST', body: JSON.stringify(data) }),
  updateAttribute: (attributeId: string, data: Record<string, unknown>) =>
    authRequest<any>(`/categories/attributes/${attributeId}`, { method: 'PATCH', body: JSON.stringify(data) }),
  removeAttribute: (attributeId: string) =>
    authRequest<any>(`/categories/attributes/${attributeId}`, { method: 'DELETE' }),
  reorderAttributes: (categoryId: string, attributeIds: string[]) =>
    authRequest<any[]>(`/categories/${categoryId}/attributes/reorder`, {
      method: 'PATCH',
      body: JSON.stringify({ attributeIds }),
    }),
};

export const categoriesApi = {
  tree: () => request<any[]>('/categories', { cache: 'default' }),
  attributes: (categoryId: string) =>
    request<any[]>(`/categories/${categoryId}/attributes`, { cache: 'default' }),
};

export const offeringsApi = {
  listPublic: (params: { providerId?: string; serviceId?: string; categoryId?: string; q?: string; limit?: number } = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => v != null && v !== '' && qs.set(k, String(v)));
    return request<any[]>(`/service-offerings${qs.toString() ? `?${qs}` : ''}`);
  },
  create: (data: {
    serviceId: string;
    title?: string;
    description?: string;
    basePrice?: number | null;
    priceType?: 'FIXED' | 'HOURLY' | 'PER_DAY' | 'STARTING_FROM' | 'CUSTOM_QUOTE';
    pricingMode?: 'FIXED' | 'STARTING_FROM' | 'DISCUSS';
    duration?: string;
    availabilityNote?: string;
    images?: Array<{ storageKey: string; url?: string }>;
    attributeValues?: Record<string, unknown>;
  }) => authRequest<any>('/provider/service-offerings', { method: 'POST', body: JSON.stringify(data) }),
  mine: () => authRequest<any[]>('/provider/service-offerings'),
  getOne: (id: string) => authRequest<any>(`/provider/service-offerings/${id}`),
  update: (id: string, data: Record<string, unknown>) =>
    authRequest<any>(`/provider/service-offerings/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  remove: (id: string) => authRequest<any>(`/provider/service-offerings/${id}`, { method: 'DELETE' }),
  getPublic: (id: string) => request<any>(`/service-offerings/${id}`, undefined, true),
};

/** Chats that started in the last `days`, and how far they came. */
export interface AdminChatJourney {
  days: number;
  chats: number;
  quotes: number;
  bookings: number;
  completed: number;
  confirmedLater: number;
}

export interface AdminDashboardStats {
  peopleToFind: number;
  openPromises: number;
  totalUsers: number;
  totalProviders: number;
  verifiedProviders: number;
  activeSubscriptions: number;
  activeBookings: number;
  completedBookings: number;
  newServiceRequestsLast7Days: number;
  openReports: number;
  openDisputes: number;
  pendingProviderApplications: number;
  pendingVerifications?: number;
}

export interface TrustOverview {
  totalUsers: number;
  pendingProviderApplications: number;
  pendingProviderVerifications: number;
  flaggedAccounts: number;
  highRiskInvestigations: number;
  openReports: number;
  confirmedCases: number;
  recentEvents: { id: string; userId: string | null; eventType: string; createdAt: string }[];
}

export interface TrustFlaggedAccount {
  id: string;
  firstName: string;
  lastName: string;
  role: 'CLIENT' | 'PROVIDER' | 'ADMIN';
  createdAt: string;
  riskAssessments: {
    id: string;
    riskScore: number;
    riskLevel: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';
    assessmentStatus: string;
    summary: string | null;
    createdAt: string;
    indicators: { id: string; indicatorType: string; points: number; reason: string }[];
  }[];
}

export const trustSafetyAdminApi = {
  overview: () => authRequest<TrustOverview>('/trust/admin/overview'),
  flaggedAccounts: (page = 1, limit = 25) =>
    authRequest<{ items: TrustFlaggedAccount[]; total: number; page: number; limit: number }>(
      `/trust/admin/flagged-accounts?page=${page}&limit=${limit}`,
    ),
  account: (userId: string) => authRequest<any>(`/trust/admin/accounts/${encodeURIComponent(userId)}`),
  reports: (page = 1, limit = 25) =>
    authRequest<{ items: any[]; total: number; page: number; limit: number }>(
      `/trust/admin/reports?page=${page}&limit=${limit}`,
    ),
  reassess: (userId: string) =>
    authRequest<any>(`/trust/admin/reassess/${encodeURIComponent(userId)}`, { method: 'POST' }),
  screenProvider: (userId: string) =>
    authRequest<any>(`/trust/admin/accounts/${encodeURIComponent(userId)}/provider-screening`, {
      method: 'POST',
    }),
  reviewAssessment: (id: string, status: 'REVIEWED' | 'DISMISSED' | 'CONFIRMED', note: string) =>
    authRequest<any>(`/trust/admin/assessments/${encodeURIComponent(id)}/review`, {
      method: 'POST',
      body: JSON.stringify({ status, note }),
    }),
  updateReport: (id: string, status: 'UNDER_INVESTIGATION' | 'RESOLVED' | 'DISMISSED', resolution?: string) =>
    authRequest<any>(`/trust/admin/reports/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, resolution }),
    }),
  createRestriction: (userId: string, restrictionType: string, reason: string, expiresAt?: string) =>
    authRequest<any>('/trust/admin/restrictions', {
      method: 'POST',
      body: JSON.stringify({ userId, restrictionType, reason, expiresAt }),
    }),
  liftRestriction: (id: string, reason: string) =>
    authRequest<any>(`/trust/admin/restrictions/${encodeURIComponent(id)}/lift`, {
      method: 'PATCH',
      body: JSON.stringify({ reason }),
    }),
};

export interface AdminBusinessAnalytics {
  periodDays: number;
  periodLabel: string;
  periodStart: string;
  generatedAt: string;
  providers: {
    registered: number;
    active: number;
    availableNow: number;
    newInPeriod: number;
    newInPreviousPeriod: number;
    activeRate: number;
    newChange: number | null;
  };
  bookings: {
    totalRequests: number;
    requestsInPeriod: number;
    requestsInPreviousPeriod: number;
    bookingsInPeriod: number;
    bookingsInPreviousPeriod: number;
    successfulConnections: number;
    successfulConnectionsInPreviousPeriod: number;
    cancelledInPeriod: number;
    connectionRate: number;
    requestsChange: number | null;
    connectionsChange: number | null;
  };
  complaints: {
    total: number;
    inPeriod: number;
    inPreviousPeriod: number;
    open: number;
    openReports: number;
    openDisputes: number;
    reportsInPeriod: number;
    disputesInPeriod: number;
    reportsTotal: number;
    disputesTotal: number;
    change: number | null;
  };
  users: {
    total: number;
    newInPeriod: number;
    newInPreviousPeriod: number;
    activeInPeriod: number;
    activeInPreviousPeriod: number;
    inactive: number;
    churned: number;
    deactivated: number;
    suspended: number;
    churnRate: number;
    retentionRate: number;
    newChange: number | null;
    activeChange: number | null;
  };
}

export interface AdminUser {
  id: string;
  email: string;
  phone: string | null;
  firstName: string;
  lastName: string;
  role: 'CLIENT' | 'PROVIDER' | 'ADMIN';
  status: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED' | 'PENDING_VERIFICATION';
  emailVerified: boolean;
  phoneVerified: boolean;
  createdAt: string;
  providers: AdminProviderLite[];
}

export interface AdminProviderLite {
  id: string;
  businessName: string;
  providerType: string | null;
  verificationStatus: string;
  subscriptionStatus: string;
  availabilityStatus: string;
}

export interface AdminProviderDetail extends AdminProviderLite {
  description: string | null;
  bio: string | null;
  phone: string | null;
  onboardingStep: string;
  onboardingCompletedAt: string | null;
  logoUrl: string | null;
  registrationNumber: string | null;
  representativeName: string | null;
  teamSize: number | null;
  serviceRadiusKm: number;
  yearsOfExperience: number;
  identityVerified: boolean;
  businessVerified: boolean;
  verificationExpiresAt: string | null;
  rating: string | number;
  reviewCount: number;
  verifiedReviewCount: number;
  responseRate: string | number;
  responseTimeMinutes: number | null;
  createdAt: string;
  updatedAt: string;
  location: any | null;
  workspace: { id: string; name: string; type: string; status: string };
  services: any[];
  verifications: any[];
  subscriptions: any[];
  _count: {
    services: number;
    bookings: number;
    reviews: number;
    serviceRequests: number;
    verifications: number;
  };
}

export interface AdminUserDetail {
  id: string;
  email: string;
  phone: string | null;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  role: AdminUser['role'];
  status: AdminUser['status'];
  emailVerified: boolean;
  phoneVerified: boolean;
  locale: string;
  createdAt: string;
  updatedAt: string;
  clientProfile: { id: string; bio: string | null; createdAt: string; _count: { serviceRequests: number; bookings: number; reviews: number } } | null;
  providers: AdminProviderDetail[];
  providerApplications: {
    id: string;
    status: string;
    businessName: string;
    providerType: string;
    decisionNote: string | null;
    createdAt: string;
    reviewedAt: string | null;
  }[];
  _count: { reportsFiled: number; disputesRaised: number; disputesAgainst: number };
}

export interface AdminUsersPage {
  items: AdminUser[];
  total: number;
  page: number;
  limit: number;
}

export interface AdminBadge {
  id: string;
  targetType: 'USER' | 'PROVIDER';
  userId: string | null;
  providerId: string | null;
  status: 'ACTIVE' | 'REVOKED';
  reason: string;
  revocationReason: string | null;
  grantedAt: string;
  revokedAt: string | null;
  grantedBy: { id: string; firstName: string; lastName: string; email: string } | null;
  revokedBy: { id: string; firstName: string; lastName: string; email: string } | null;
}

export interface AdminBadgeProvider {
  id: string;
  businessName: string;
  providerType: string | null;
  verificationStatus: string;
  availabilityStatus: string;
  adminBadge: AdminBadge | null;
}

export interface AdminBadgeUser {
  id: string;
  email: string;
  phone: string | null;
  firstName: string;
  lastName: string;
  role: AdminUser['role'];
  status: AdminUser['status'];
  emailVerified: boolean;
  phoneVerified: boolean;
  createdAt: string;
  adminBadge: AdminBadge | null;
  providers: AdminBadgeProvider[];
}

export interface AdminBadgeSearchPage {
  items: AdminBadgeUser[];
  total: number;
  page: number;
  limit: number;
}

export interface AdminAuditLog {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  actor: {
    firstName: string;
    lastName: string;
    email: string;
  } | null;
}

export interface AdminAuditLogsPage {
  items: AdminAuditLog[];
  total: number;
  page: number;
  limit: number;
}

export interface AdminSubscription {
  id: string;
  status: 'ACTIVE' | 'EXPIRED' | 'CANCELLED' | 'PAST_DUE' | 'TRIALING';
  startDate: string;
  renewalDate: string | null;
  endDate: string | null;
  createdAt: string;
  provider: {
    id: string;
    businessName: string;
    providerType: ProviderType | null;
    subscriptionStatus: 'ACTIVE' | 'EXPIRED' | 'CANCELLED' | 'PAST_DUE' | 'TRIALING';
    user: { firstName: string; lastName: string; email: string };
  };
  plan: {
    id: string;
    name: string;
    workspaceType: ProviderType;
    price: string | number;
    currency: string;
    billingInterval: 'MONTHLY' | 'YEARLY';
  };
  transactions: {
    id: string;
    amount: string | number;
    currency: string;
    paymentProvider: string;
    paymentStatus: 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'REFUNDED';
    createdAt: string;
  }[];
}

export interface AdminSubscriptionsPage {
  items: AdminSubscription[];
  total: number;
  page: number;
  limit: number;
  stats: {
    active: number;
    pastDue: number;
    expiringSoon: number;
    billingIssues: number;
  };
}

export const aiApi = {
  status: () => request<any>('/ai/status'),
  conversations: () => authRequest<{ conversations: Array<{ id: string; title: string; language: string; createdAt: string; updatedAt: string }> }>('/ai/conversations'),
  conversation: (conversationId: string) => authRequest<{ conversation: any; messages: Array<{ id: string; role: 'user' | 'assistant' | 'tool'; content: string; createdAt: string }> }>(`/ai/conversations/${conversationId}`),
  createConversation: (title = 'New conversation') => authRequest<{ conversation: any }>('/ai/conversations', { method: 'POST', body: JSON.stringify({ title }) }),
  deleteConversation: (conversationId: string) => authRequest<{ id: string; deleted: boolean }>(`/ai/conversations/${conversationId}`, { method: 'DELETE' }),
  deleteAllConversations: () => authRequest<{ deleted: number; all: boolean }>('/ai/conversations', { method: 'DELETE' }),
  providerDescription: (data: any) => authRequest<any>('/ai/provider/description', { method: 'POST', body: JSON.stringify(data) }),
  providerProfileTips: () => authRequest<any>('/ai/provider/profile-tips', { method: 'POST' }),
  providerReplyDraft: (data: any) => authRequest<any>('/ai/provider/reply-draft', { method: 'POST', body: JSON.stringify(data) }),
  providerQuoteDraft: (data: any) => authRequest<any>('/ai/provider/quote-draft', { method: 'POST', body: JSON.stringify(data) }),
  providerBusinessInsights: () => authRequest<any>('/ai/provider/business-insights'),
  translate: (data: { text: string; targetLanguage: string; sourceLanguage?: string }) =>
    authRequest<any>('/ai/translate', { method: 'POST', body: JSON.stringify(data) }),
  adminSettings: () => authRequest<any>('/admin/ai/settings'),
  adminUpdateSettings: (data: any) => authRequest<any>('/admin/ai/settings', { method: 'PATCH', body: JSON.stringify(data) }),
  adminUsage: (days = 30) => authRequest<any>(`/admin/ai/usage?days=${days}`),
};

export const adminApi = {
  dashboard: () => authRequest<AdminDashboardStats>('/admin/dashboard'),
  chatJourney: (days: number) => authRequest<AdminChatJourney>(`/admin/chat-journey?days=${days}`),
  business: (days: number) => authRequest<AdminBusinessAnalytics>(`/admin/business?days=${days}`),
  users: (params: { search?: string; role?: AdminUser['role']; status?: AdminUser['status']; page?: number }) => {
    const query = new URLSearchParams();
    if (params.search) query.set('search', params.search);
    if (params.role) query.set('role', params.role);
    if (params.status) query.set('status', params.status);
    if (params.page) query.set('page', String(params.page));
    return authRequest<AdminUsersPage>(`/admin/users?${query.toString()}`);
  },
  user: (id: string) => authRequest<AdminUserDetail>(`/admin/users/${id}`),
  setUserStatus: (id: string, status: 'ACTIVE' | 'SUSPENDED') =>
    authRequest<AdminUser>(`/admin/users/${id}/${status === 'SUSPENDED' ? 'suspend' : 'activate'}`, {
      method: 'PATCH',
    }),
  /** Only for an account with a phone number and no email. */
  passwordCode: (id: string) =>
    authRequest<{ code: string; phone: string; minutes: number }>(`/admin/users/${id}/password-code`, { method: 'POST' }),
  deleteUser: (id: string) =>
    authRequest<{ id: string; deleted: boolean; anonymized: boolean }>(`/admin/users/${id}`, {
      method: 'DELETE',
    }),
  updateProvider: (id: string, data: Record<string, unknown>) =>
    authRequest<any>(`/admin/providers/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  verifyProvider: (id: string, note?: string) =>
    authRequest<any>(`/admin/providers/${id}/verify`, {
      method: 'POST',
      body: JSON.stringify({ note }),
    }),
  unverifyProvider: (id: string, reason: string) =>
    authRequest<any>(`/admin/providers/${id}/unverify`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  searchVerificationBadges: (params: { search?: string; page?: number }) => {
    const query = new URLSearchParams();
    if (params.search) query.set('search', params.search);
    if (params.page) query.set('page', String(params.page));
    return authRequest<AdminBadgeSearchPage>(`/admin/verification-badges?${query.toString()}`);
  },
  grantUserBadge: (userId: string, reason: string) =>
    authRequest<AdminBadge>(`/admin/verification-badges/users/${userId}`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  revokeUserBadge: (userId: string, reason: string) =>
    authRequest<AdminBadge>(`/admin/verification-badges/users/${userId}/revoke`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  grantProviderBadge: (providerId: string, reason: string) =>
    authRequest<AdminBadge>(`/admin/verification-badges/providers/${providerId}`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  revokeProviderBadge: (providerId: string, reason: string) =>
    authRequest<AdminBadge>(`/admin/verification-badges/providers/${providerId}/revoke`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  plans: () => authRequest<SubscriptionPlan[]>('/subscriptions/admin/plans'),
  updatePlan: (id: string, changes: PlanChanges) =>
    authRequest<SubscriptionPlan>(`/subscriptions/admin/plans/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(changes),
    }),
  updatePlanRules: (id: string, rules: Record<string, number | boolean | null>) =>
    authRequest<SubscriptionPlan>(`/subscriptions/admin/plans/${id}/rules`, {
      method: 'PATCH',
      body: JSON.stringify({ rules }),
    }),
  auditLogs: (params: { search?: string; action?: string; entity?: string; page?: number }) => {
    const query = new URLSearchParams();
    if (params.search) query.set('search', params.search);
    if (params.action) query.set('action', params.action);
    if (params.entity) query.set('entity', params.entity);
    if (params.page) query.set('page', String(params.page));
    return authRequest<AdminAuditLogsPage>(`/admin/audit-logs?${query.toString()}`);
  },
  subscriptions: (params: {
    search?: string;
    status?: AdminSubscription['status'];
    providerType?: ProviderType;
    billingIssues?: boolean;
    page?: number;
  }) => {
    const query = new URLSearchParams();
    if (params.search) query.set('search', params.search);
    if (params.status) query.set('status', params.status);
    if (params.providerType) query.set('providerType', params.providerType);
    if (params.billingIssues) query.set('billingIssues', 'true');
    if (params.page) query.set('page', String(params.page));
    return authRequest<AdminSubscriptionsPage>(`/admin/subscriptions?${query.toString()}`);
  },
};

/**
 * "Become a provider": a client applies from their existing account and an
 * admin approves, which upgrades THAT account in place. Deliberately not a
 * link to /register — that path creates a second user row and strands the
 * applicant's request history on the old one.
 */
export const providerApplicationsApi = {
  submit: (data: {
    providerType: 'INDIVIDUAL' | 'TEAM' | 'BUSINESS' | 'AGENCY';
    businessName: string;
    description?: string;
    phone?: string;
    yearsOfExperience?: number;
    registrationNumber?: string;
    idNumber?: string;
    websiteUrl?: string;
    categories?: string[];
  }) => authRequest<any>('/provider-applications', { method: 'POST', body: JSON.stringify(data) }),
  mine: () => authRequest<any[]>('/provider-applications/mine'),
};

export const adminProviderApplicationsApi = {
  list: (status?: 'PENDING' | 'APPROVED' | 'REJECTED') =>
    authRequest<any[]>(`/admin/provider-applications${status ? `?status=${status}` : ''}`),
  getOne: (id: string) => authRequest<any>(`/admin/provider-applications/${id}`),
  finishSetup: (userId: string, data: Record<string, unknown>) =>
    authRequest<{ providerId: string; online: boolean }>(`/admin/provider-applications/users/${userId}/finish-setup`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  makeProvider: (userId: string) => authRequest<any>(`/admin/provider-applications/users/${userId}`, { method: 'POST' }),
  approve: (id: string, note?: string, licences?: { id: string; expiresOn: string }[]) =>
    authRequest<any>(`/admin/provider-applications/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ note, licences }),
    }),
  reject: (id: string, reason: string) =>
    authRequest<any>(`/admin/provider-applications/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
};

export const adminPersonalizationApi = {
  getWeights: () => authRequest<Record<string, number>>('/personalization/admin/ranking-weights'),
  updateWeights: (weights: Record<string, number>) =>
    authRequest<Record<string, number>>('/personalization/admin/ranking-weights', {
      method: 'PATCH',
      body: JSON.stringify(weights),
    }),
};

export const providerInsightsApi = {
  get: () =>
    authRequest<{
      recommendedActions: { action: string; label: string }[];
      opportunities: any[];
      profileStrength: { percent: number; checklist: { id: string; label: string; checked: boolean }[] };
    }>('/personalization/provider-insights'),
};

export interface ProviderAnalyticsSummary {
  periodLabel: string;
  profileViews: number;
  serviceViews: number;
  requests: number;
  quotesSent: number;
  bookings: number;
  conversionRate: number;
  topSearchedService: { serviceId: string; serviceName: string; count: number } | null;
  mostViewedService: { serviceOfferingId: string; serviceName: string; count: number } | null;
}

export const providerAnalyticsApi = {
  get: () => authRequest<ProviderAnalyticsSummary>('/personalization/provider-analytics'),
};

export const filesApi = {
  uploadImage: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return authRequest<{ key: string; url: string }>('/files/upload', { method: 'POST', body: form });
  },
};

export const portfolioApi = {
  mine: () => authRequest<PortfolioProject[]>('/providers/me/portfolios'),
  styles: () => authRequest<PortfolioStyles>('/providers/me/portfolios/styles'),
  create: (data: Record<string, unknown>) =>
    authRequest<PortfolioProject>('/providers/me/portfolios', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: Record<string, unknown>) =>
    authRequest<PortfolioProject>(`/providers/me/portfolios/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  remove: (id: string) => authRequest<any>(`/providers/me/portfolios/${id}`, { method: 'DELETE' }),
  addImage: (portfolioId: string, data: Record<string, unknown>) =>
    authRequest<PortfolioMedia>(`/providers/me/portfolios/${portfolioId}/images`, { method: 'POST', body: JSON.stringify(data) }),
  nameImage: (imageId: string, caption: string) =>
    authRequest<PortfolioMedia>(`/providers/me/portfolios/images/${imageId}`, { method: 'PATCH', body: JSON.stringify({ caption }) }),
  removeImage: (imageId: string) =>
    authRequest<any>(`/providers/me/portfolios/images/${imageId}`, { method: 'DELETE' }),
  uploadImage: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return authRequest<{ key: string; url: string }>('/files/upload', { method: 'POST', body: form });
  },
  uploadVideo: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return authRequest<{ key: string; url: string }>('/files/upload-video', { method: 'POST', body: form });
  },
};

export const personalizationApi = {
  home: (lat?: number, lng?: number) => {
    const qs = new URLSearchParams();
    if (lat != null) qs.set('lat', String(lat));
    if (lng != null) qs.set('lng', String(lng));
    return authRequest<any>(`/personalization/home?${qs.toString()}`);
  },
  providers: (params: { serviceId?: string; categoryId?: string; lat?: number; lng?: number } = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => v != null && qs.set(k, String(v)));
    return authRequest<any[]>(`/personalization/providers?${qs.toString()}`);
  },
  services: () => authRequest<any[]>('/personalization/services'),
  interests: () => authRequest<any[]>('/personalization/interests'),
  getPreferences: () => authRequest<any>('/personalization/preferences'),
  updatePreferences: (data: Record<string, unknown>) =>
    authRequest<any>('/personalization/preferences', { method: 'PATCH', body: JSON.stringify(data) }),
};

export const interactionsApi = {
  // Fire-and-forget from the frontend for pure navigation events with no
  // natural backend hook (e.g. a search query). Most interactions are
  // recorded automatically server-side instead.
  record: (data: { type: string; entityType?: string; entityId?: string; metadata?: Record<string, unknown> }) =>
    authRequest<void>('/personalization/interactions', { method: 'POST', body: JSON.stringify(data) }).catch(
      () => undefined, // best-effort — never let a tracking call break the UI
    ),
};

export type AssistantConnection = { id: string; name: string; scopes: string[]; createdAt: string; lastUsedAt: string | null };

/** AI assistants, such as Claude, that a customer lets see their bookings. */
export const assistantsApi = {
  list: () => authRequest<AssistantConnection[]>('/assistants'),
  disconnect: (id: string) => authRequest<{ success: boolean }>(`/assistants/${id}`, { method: 'DELETE' }),
  request: (query: string) => authRequest<{ assistant: string; scopes: string[]; declineUrl: string }>(`/assistants/request${query}`),
  approve: (params: Record<string, string>) =>
    authRequest<{ redirectTo: string }>('/assistants/approve', { method: 'POST', body: JSON.stringify(params) }),
};

export const usersApi = {
  me: () =>
    authRequest<{
      id: string;
      email: string;
      phone?: string | null;
      firstName: string;
      lastName: string;
      avatarUrl: string | null;
      role: 'CLIENT' | 'PROVIDER' | 'ADMIN';
      status: string;
      emailVerified: boolean;
      phoneVerified: boolean;
      locale: string;
      countryCode?: string;
      displayCurrency?: string | null;
      googleLinked: boolean;
      googleEmail: string | null;
      hasPassword: boolean;
    }>('/users/me'),
  updateMe: (data: {
    phone?: string | null;
    firstName?: string;
    lastName?: string;
    avatarUrl?: string;
    displayCurrency?: string | null;
  }) =>
    authRequest<any>('/users/me', { method: 'PATCH', body: JSON.stringify(data) }),
  // Returns the updated user, same shape as `me`, so the caller can update its
  // session copy without a second request.
  updateLocale: (locale: string) =>
    authRequest<{ locale: string }>('/users/me/locale', {
      method: 'PATCH',
      body: JSON.stringify({ locale }),
    }),
  exportMe: () => authRequest<any>('/users/me/export'),
  deleteMe: (password: string) =>
    authRequest<{ success: boolean }>('/users/me', {
      method: 'DELETE',
      body: JSON.stringify({ password }),
    }),
};

export interface ClientProfile {
  id: string;
  userId: string;
  bio: string | null;
  createdAt: string;
  updatedAt: string;
  user: {
    id: string;
    email: string;
    phone: string | null;
    firstName: string;
    lastName: string;
    avatarUrl: string | null;
  };
}

// A client's own profile (spec §3). Mirrors ClientsController 1:1 — GET/PATCH
// /clients/me, CLIENT role only. `updateMe` sends only the fields it means to
// change so a partial save can never blank a field the caller didn't touch.
export const clientsApi = {
  getMe: () => authRequest<ClientProfile>('/clients/me'),
  updateMe: (data: { firstName?: string; lastName?: string; bio?: string; avatarUrl?: string }) =>
    authRequest<ClientProfile>('/clients/me', { method: 'PATCH', body: JSON.stringify(data) }),
  // Reuses the general upload endpoint every other image uses (portfolio,
  // review photos) — no client-specific upload path.
  uploadAvatar: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return authRequest<{ key: string; url: string }>('/files/upload', { method: 'POST', body: form });
  },
};

export const providersApi = {
  // Uses request's optional-auth mode: OptionalJwtAuthGuard records a
  // VIEW_PROVIDER interaction server-side when the viewer is logged in
  // (spec §7 profile views), but the route stays public either way.
  // Passing coords adds distanceKm / servesQueriedLocation to the response
  // (spec §12 "Serves your area").
  getPublic: (id: string, coords?: { lat: number; lng: number }) =>
    request<any>(`/providers/${id}${coords ? `?lat=${coords.lat}&lng=${coords.lng}` : ''}`, undefined, true),
  getContact: (id: string) =>
    authRequest<{ phone: string | null; email: string | null }>(`/providers/${id}/contact`),
  compare: (ids: string[]) => request<any[]>(`/providers/compare?ids=${ids.join(',')}`),
  getMe: () => authRequest<any>('/providers/me/profile'),
  updateMe: (data: {
    businessName?: string;
    description?: string;
    bio?: string;
    phone?: string;
    yearsOfExperience?: number;
    serviceRadiusKm?: number;
    availabilityStatus?: 'AVAILABLE' | 'BUSY' | 'UNAVAILABLE';
    logoUrl?: string;
  }) => authRequest<any>('/providers/me/profile', { method: 'PATCH', body: JSON.stringify(data) }),
  uploadLogo: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return authRequest<{ key: string; url: string }>('/files/upload', { method: 'POST', body: form, headers: {} as any });
  },
  setLocation: (data: { latitude: number; longitude: number; addressLine?: string; city?: string; label?: string }) =>
    authRequest<any>('/providers/me/location', { method: 'PATCH', body: JSON.stringify(data) }),
  addServiceArea: (data: { label: string; latitude: number; longitude: number; radiusKm: number }) =>
    authRequest<any>('/providers/me/service-areas', { method: 'POST', body: JSON.stringify(data) }),
  removeServiceArea: (id: string) => authRequest<any>(`/providers/me/service-areas/${id}`, { method: 'DELETE' }),
};

export interface ProviderExperience {
  id: string;
  providerId: string;
  title: string;
  organization: string;
  location: string | null;
  startDate: string;
  endDate: string | null;
  isCurrent: boolean;
  description: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProviderEducation {
  id: string;
  providerId: string;
  school: string;
  degree: string | null;
  fieldOfStudy: string | null;
  skills: string[];
  startDate: string | null;
  endDate: string | null;
  description: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface ExperienceInput {
  title: string;
  organization: string;
  location?: string;
  startDate: string;
  endDate?: string | null;
  isCurrent?: boolean;
  description?: string;
  position?: number;
}

export interface EducationInput {
  school: string;
  degree?: string;
  fieldOfStudy?: string;
  skills?: string[];
  startDate?: string | null;
  endDate?: string | null;
  description?: string;
  position?: number;
}

export const professionalProfileApi = {
  listExperience: () => authRequest<ProviderExperience[]>('/providers/me/experience'),
  createExperience: (data: ExperienceInput) =>
    authRequest<ProviderExperience>('/providers/me/experience', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateExperience: (id: string, data: Partial<ExperienceInput>) =>
    authRequest<ProviderExperience>(`/providers/me/experience/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  removeExperience: (id: string) =>
    authRequest<{ success: boolean }>(`/providers/me/experience/${id}`, { method: 'DELETE' }),

  listEducation: () => authRequest<ProviderEducation[]>('/providers/me/education'),
  createEducation: (data: EducationInput) =>
    authRequest<ProviderEducation>('/providers/me/education', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateEducation: (id: string, data: Partial<EducationInput>) =>
    authRequest<ProviderEducation>(`/providers/me/education/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  removeEducation: (id: string) =>
    authRequest<{ success: boolean }>(`/providers/me/education/${id}`, { method: 'DELETE' }),
};

export type WorkspaceType = 'INDIVIDUAL' | 'TEAM' | 'BUSINESS' | 'AGENCY';
export type WorkspaceMemberRole = 'OWNER' | 'MANAGER' | 'MEMBER';
export type WorkspaceMemberStatus = 'INVITED' | 'ACTIVE' | 'REMOVED';

export interface WorkspaceProviderSummary {
  id: string;
  businessName: string;
  logoUrl: string | null;
  verificationStatus: string;
  subscriptionStatus: string;
  availabilityStatus: string;
  rating: number;
  reviewCount: number;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  type: WorkspaceType;
  status: 'ACTIVE' | 'SUSPENDED' | 'CLOSED';
  provider: WorkspaceProviderSummary | null;
}

export interface WorkspaceMembershipSummary {
  membershipId: string;
  role: WorkspaceMemberRole;
  status: WorkspaceMemberStatus;
  joinedAt: string | null;
  workspace: Workspace;
}

export interface WorkspaceMember {
  branchId?: string | null;
  id: string;
  role: WorkspaceMemberRole;
  status: WorkspaceMemberStatus;
  invitedEmail: string | null;
  createdAt: string;
  user: { id: string; firstName: string; lastName: string; email: string; avatarUrl: string | null };
}

export interface WorkspaceInvitation {
  id: string;
  workspaceId: string;
  email: string;
  role: WorkspaceMemberRole;
  invitedById: string;
  expiresAt: string;
  acceptedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
  invitedBy?: { id: string; firstName: string; lastName: string; email: string };
}

export interface WorkspaceInvitationPreview {
  workspace: { id: string; name: string; type: WorkspaceType };
  email: string;
  role: WorkspaceMemberRole;
  inviterName: string;
  expiresAt: string;
}

export interface WorkspaceAuditEntry {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  actor: { id: string; firstName: string; lastName: string; email: string } | null;
}

// The workspace switcher's data source (spec §1/§6) plus per-workspace
// membership management. Mirrors the backend's WorkspacesModule 1:1 — see
// apps/api/src/workspaces.
export const workspacesApi = {
  listMine: () => authRequest<WorkspaceMembershipSummary[]>('/workspaces'),
  getContext: (workspaceId: string) =>
    authRequest<Workspace & { memberships: { id: string; userId: string; role: WorkspaceMemberRole }[] }>(
      `/workspaces/${workspaceId}`,
    ),
  update: (workspaceId: string, data: { name?: string }) =>
    authRequest<Workspace>(`/workspaces/${workspaceId}`, { method: 'PATCH', body: JSON.stringify(data) }),
  listMembers: (workspaceId: string) => authRequest<WorkspaceMember[]>(`/workspaces/${workspaceId}/members`),
  inviteMember: (workspaceId: string, data: { email: string; role: 'MANAGER' | 'MEMBER' }) =>
    authRequest<WorkspaceInvitation>(`/workspaces/${workspaceId}/members`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  listInvitations: (workspaceId: string) =>
    authRequest<WorkspaceInvitation[]>(`/workspaces/${workspaceId}/invitations`),
  revokeInvitation: (workspaceId: string, invitationId: string) =>
    authRequest<{ success: boolean }>(`/workspaces/${workspaceId}/invitations/${invitationId}`, { method: 'DELETE' }),
  updateMemberRole: (workspaceId: string, membershipId: string, role: 'MANAGER' | 'MEMBER') =>
    authRequest<WorkspaceMember>(`/workspaces/${workspaceId}/members/${membershipId}`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
  removeMember: (workspaceId: string, membershipId: string) =>
    authRequest<WorkspaceMember>(`/workspaces/${workspaceId}/members/${membershipId}`, { method: 'DELETE' }),
  transferOwnership: (workspaceId: string, membershipId: string) =>
    authRequest<Workspace>(`/workspaces/${workspaceId}/ownership/transfer`, {
      method: 'POST',
      body: JSON.stringify({ membershipId }),
    }),
  acceptInvite: (workspaceId: string, membershipId: string) =>
    authRequest<WorkspaceMember>(`/workspaces/${workspaceId}/members/${membershipId}/accept`, { method: 'POST' }),
  listAudit: (workspaceId: string) => authRequest<WorkspaceAuditEntry[]>(`/workspaces/${workspaceId}/audit`),
  assignRequest: (workspaceId: string, requestId: string, membershipId: string | null) =>
    authRequest<unknown>(`/workspaces/${workspaceId}/assignments/requests/${requestId}`, {
      method: 'PATCH',
      body: JSON.stringify({ membershipId }),
    }),
  assignBooking: (workspaceId: string, bookingId: string, membershipId: string | null) =>
    authRequest<unknown>(`/workspaces/${workspaceId}/assignments/bookings/${bookingId}`, {
      method: 'PATCH',
      body: JSON.stringify({ membershipId }),
    }),
  getInvitation: (token: string) =>
    request<WorkspaceInvitationPreview>(`/workspace-invitations/${encodeURIComponent(token)}`),
  acceptInvitation: (token: string) =>
    authRequest<Workspace & { memberships: { id: string; userId: string; role: WorkspaceMemberRole }[] }>(
      `/workspace-invitations/${encodeURIComponent(token)}/accept`,
      { method: 'POST' },
    ),
};

/** A limit of null means no limit. */
export type PlanChanges = Partial<
  Pick<SubscriptionPlan, 'maxServices' | 'maxPortfolioImages' | 'maxPortfolioVideos' | 'isActive'> & { price: number }
>;

export interface SubscriptionPlan {
  id: string;
  workspaceType: WorkspaceType;
  name: string;
  price: string | number;
  currency: string;
  billingInterval: 'MONTHLY' | 'YEARLY';
  maxServices: number | null;
  maxPortfolioImages: number | null;
  maxPortfolioVideos: number | null;
  maxMonthlyRequests: number | null;
  maxTeamMembers: number | null;
  maxManagedProviders: number | null;
  features: Record<string, unknown> | null;
  isActive: boolean;
  isDefault: boolean;
  rules?: PlanRule[];
}

/** One thing a plan allows or not. A limit of null means no limit. */
export interface PlanRule {
  key: string;
  kind: 'limit' | 'switch';
  allowed: boolean;
  limit: number | null;
}

export interface ProviderSubscription {
  id: string;
  status: 'ACTIVE' | 'PAST_DUE' | 'TRIALING' | 'CANCELLED' | 'EXPIRED';
  startDate: string;
  renewalDate: string | null;
  endDate: string | null;
  plan: SubscriptionPlan;
}

export interface EntitlementUsage {
  resource: 'services' | 'portfolioItems' | 'teamMembers' | 'managedProviders';
  label: string;
  used: number;
  limit: number | null;
}

export interface UsageSummary {
  plan: SubscriptionPlan | null;
  resources: EntitlementUsage[];
}

// Type-specific plans + backend-enforced entitlements (spec §7). Mirrors
// SubscriptionsService/EntitlementsService — see apps/api/src/subscriptions.
export const subscriptionsApi = {
  plans: (workspaceType?: WorkspaceType) =>
    request<SubscriptionPlan[]>(`/subscriptions/plans${workspaceType ? `?providerType=${workspaceType}` : ''}`),
  listPlans: (workspaceType?: WorkspaceType) =>
    request<SubscriptionPlan[]>(`/subscriptions/plans${workspaceType ? `?providerType=${workspaceType}` : ''}`),
  me: () => authRequest<ProviderSubscription | null>('/subscriptions/me'),
  current: () => authRequest<ProviderSubscription | null>('/subscriptions/me'),
  usage: () => authRequest<any>('/subscriptions/me/usage'),
  history: () => authRequest<any[]>('/subscriptions/me/history'),
  upgrade: (planId: string) =>
    authRequest<{ plan: SubscriptionPlan }>('/subscriptions/upgrade', {
      method: 'POST',
      body: JSON.stringify({ planId }),
    }),
  downgrade: (planId: string) =>
    authRequest<any>('/subscriptions/downgrade', {
      method: 'POST',
      body: JSON.stringify({ planId }),
    }),
  renew: () =>
    authRequest<{ checkoutUrl: string }>('/subscriptions/renew', { method: 'POST' }),
  initializePayment: (planId: string) =>
    authRequest<{ checkoutUrl: string }>('/payments/initialize', {
      method: 'POST',
      body: JSON.stringify({ planId }),
    }),
  paymentHistory: () => authRequest<any[]>('/payments/history'),
  paymentAvailability: () => request<{ enabled: boolean }>('/payments/availability'),
  paymentStatus: (paymentId: string) =>
    authRequest<{ paymentStatus: 'PENDING' | 'SUCCEEDED' | 'FAILED'; plan?: SubscriptionPlan }>(`/payments/${paymentId}/status`),
};

export type ProviderType = 'INDIVIDUAL' | 'TEAM' | 'BUSINESS' | 'AGENCY';
export type ProviderOnboardingStep =
  | 'TYPE_SELECTION'
  | 'PROFILE_DETAILS'
  | 'SERVICES_SETUP'
  | 'VERIFICATION'
  | 'COMPLETED';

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

export const licencesApi = {
  mine: () => authRequest<ProviderLicence[]>('/provider/licences'),
  submit: (data: { category: string; legalName: string; referenceNumber: string; expiresOn: string; documents: string[] }) =>
    authRequest<ProviderLicence[]>('/provider/licences', { method: 'POST', body: JSON.stringify(data) }),
};

export interface ProviderOnboardingState {
  licences: ProviderLicence[];
  review: { status: 'WAITING' | 'REJECTED'; note: string | null; sentAt: string | null } | null;
  providerType: ProviderType | null;
  onboardingStep: ProviderOnboardingStep;
  onboardingCompletedAt: string | null;
  businessName: string;
  description: string | null;
  bio: string | null;
  phone: string | null;
  registrationNumber: string | null;
  representativeName: string | null;
  teamSize: number | null;
  logoUrl: string | null;
  location: { id: string; latitude: number; longitude: number; city: string | null; addressLine: string | null } | null;
  hasActiveOffering: boolean;
  teamMembers: { id: string; name: string | null; email: string | null; phone: string | null; role: string | null }[];
  accountPhone: string | null;
  accountEmail: string | null;
  accountAvatarUrl: string | null;
}

export const providerOnboardingApi = {
  getState: () => authRequest<ProviderOnboardingState>('/providers/me/onboarding'),
  selectType: (providerType: ProviderType) =>
    authRequest<any>('/providers/me/onboarding/type', { method: 'PATCH', body: JSON.stringify({ providerType }) }),
  updateProfile: (data: {
    businessName?: string;
    bio?: string;
    phone?: string;
    registrationNumber?: string;
    representativeName?: string;
    teamSize?: number;
    logoUrl?: string;
  }) => authRequest<any>('/providers/me/onboarding/profile', { method: 'PATCH', body: JSON.stringify(data) }),
  complete: () => authRequest<any>('/providers/me/onboarding/complete', { method: 'POST' }),
  listTeamMembers: () =>
    authRequest<ProviderOnboardingState['teamMembers']>('/providers/me/onboarding/team-members'),
  addTeamMember: (data: { name?: string; email?: string; phone?: string; role?: string }) =>
    authRequest<any>('/providers/me/onboarding/team-members', { method: 'POST', body: JSON.stringify(data) }),
  removeTeamMember: (id: string) =>
    authRequest<any>(`/providers/me/onboarding/team-members/${id}`, { method: 'DELETE' }),
  uploadLogo: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return authRequest<{ key: string; url: string }>('/files/upload', { method: 'POST', body: form });
  },
};

export const servicesApi = {
  list: (categoryId?: string) =>
    request<any[]>(`/services${categoryId ? `?categoryId=${categoryId}` : ''}`, { cache: 'default' }),
  search: (q: string, limit = 20) =>
    request<{ items: any[]; total: number }>(`/services/search?q=${encodeURIComponent(q)}&limit=${limit}`),
  /** For a picker: the services that answer a word like "plumber" or "umufotozi". */
  idsFor: (q: string) => servicesApi.search(q, 50).then(({ items }) => items.map(({ id }): string => id)),
  get: (id: string) => request<any>(`/services/${id}`),
};

export const requestAssistApi = {
  suggest: (data: { serviceId: string; description?: string; imageKey?: string }) =>
    authRequest<{
      title?: string;
      description?: string;
      attributeValues: Record<string, unknown>;
      suggestedCount: number;
      skippedCount: number;
    }>('/request-assist/suggest', { method: 'POST', body: JSON.stringify({ ...data, consentToProcess: true }) }),
  // Reuses the same general upload endpoint portfolio photos use — no new
  // upload path, just a new caller of the existing one.
  uploadImage: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return authRequest<{ key: string; url: string }>('/files/upload', { method: 'POST', body: form });
  },
};

// The fields the AI booking assistant can pre-fill — mirrors exactly what
// POST /service-requests accepts, so anything it fills flows into the
// existing request form untouched.
export interface BookingAssistFields {
  serviceId?: string;
  title?: string;
  description?: string;
  preferredDate?: string;
  preferredTime?: string;
  budgetMin?: number;
  budgetMax?: number;
  additionalNotes?: string;
  attributeValues?: Record<string, unknown>;
}

export interface BookingAssistResult {
  reply: string;
  language: 'en' | 'rw' | 'fr' | 'sw' | 'es';
  fields: BookingAssistFields;
  missingFields: ('service' | 'title' | 'description')[];
  questions: string[];
  suggestedCount: number;
  skippedCount: number;
}

export const bookingAssistApi = {
  suggest: (data: {
    message: string;
    history?: { role: 'user' | 'assistant'; text: string }[];
    language?: 'en' | 'rw' | 'fr' | 'sw' | 'es';
    serviceId?: string;
    filledFields?: ('service' | 'title' | 'description')[];
  }) =>
    authRequest<BookingAssistResult>('/booking-assist/suggest', {
      method: 'POST',
      body: JSON.stringify({ ...data, consentToProcess: true }),
    }),
};

// --- AI natural-language search (POST /search-assist/parse) ----------------
// The backend returns search criteria parsed out of a sentence; every field
// has already been validated against the live catalog there. The `filters`
// shape mirrors GET /search/providers exactly (minus sort, which the client
// controls), so results can be fetched by spreading it into searchApi.

export type SearchChipKey =
  | 'service'
  | 'provider'
  | 'location'
  | 'urgency'
  | 'budget'
  | 'experience'
  | 'rating'
  | 'verified'
  | 'attribute';

export interface SearchChip {
  key: SearchChipKey;
  /** Pre-formatted for display: budgets/ratings are language-neutral strings;
   *  attribute chips carry the attribute's own database name in `name`. */
  value: string;
  name?: string;
}

export interface ParsedSearchFilters {
  q?: string;
  serviceId?: string;
  categoryId?: string;
  lat?: number;
  lng?: number;
  radiusKm?: number;
  minRating?: number;
  minPrice?: number;
  maxPrice?: number;
  minExperience?: number;
  availableNow?: boolean;
  verifiedOnly?: boolean;
  sort: 'recommended';
}

export interface ParsedSearchResult {
  reply: string;
  language: 'en' | 'rw' | 'fr';
  filters: ParsedSearchFilters;
  /** Attribute filters keyed by slug — send as attributes[slug]=value. */
  attributes?: Record<string, string>;
  chips: SearchChip[];
  suggestedCount: number;
  skippedCount: number;
}

export const searchAssistApi = {
  // Public endpoint (same surface as GET /search) — no auth header, but the
  // API throttles it per IP since every call fans out to an AI request.
  parse: (data: { message: string; language?: 'en' | 'rw' | 'fr'; lat?: number; lng?: number; radiusKm?: number }) =>
    request<ParsedSearchResult>('/search-assist/parse', {
      method: 'POST',
      body: JSON.stringify({ ...data, consentToProcess: true }),
    }),
};

// Find For Me: the AI interprets the request and the API runs the real
// marketplace search, returning actual providers plus conversational criteria.
export interface FindForMeProvider extends ProviderSearchItem {
  score?: number;
  matchReasons?: string[];
}

export interface FindForMeResult {
  reply: string;
  language: 'en' | 'rw' | 'fr' | 'sw' | 'es';
  criteria: SearchChip[];
  filters: Record<string, unknown>;
  attributes?: Record<string, string>;
  total: number;
  page: number;
  limit: number;
  providers: FindForMeProvider[];
  alternatives: FindForMeProvider[];
  suggestions: string[];
  serviceId?: string;
  serviceLabel?: string;
  exact: boolean;
}

export const voiceApi = {
  enabled: () => request<{ enabled: boolean }>('/voice').then((answer) => answer.enabled),
  /** Kinyarwanda speech to text. The recording is not kept. */
  toText: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return request<{ text: string }>('/voice/text', { method: 'POST', body: form });
  },
};

export const findForMeApi = {
  search: (data: {
    message: string;
    history?: Array<{ role: 'user' | 'assistant'; text: string }>;
    language?: 'en' | 'rw' | 'fr' | 'sw' | 'es';
    lat?: number;
    lng?: number;
    radiusKm?: number;
    limit?: number;
    page?: number;
  }) =>
    request<FindForMeResult>('/find-for-me/search', {
      method: 'POST',
      body: JSON.stringify({ ...data, consentToProcess: true }),
    }),
};

export const requestsApi = {
  create: (data: {
    serviceId?: string;
    providerId?: string;
    serviceOfferingId?: string;
    isPublic?: boolean;
    attributeValues?: Record<string, unknown>;
    title?: string;
    description?: string;
    preferredDate: string;
    /** The client needs someone now. */
    urgent?: boolean;
    preferredTime?: string;
    budgetMin?: number;
    budgetMax?: number;
    additionalNotes?: string;
    locationId?: string;
    locationNote?: string;
    images?: string[];
  }) => authRequest<any>('/service-requests', { method: 'POST', body: JSON.stringify(data) }),

  mine: () => authRequest<any[]>('/service-requests/mine'),
  incoming: () => authRequest<any[]>('/service-requests/incoming'),
  decline: (id: string) => authRequest<any>(`/service-requests/${id}/decline`, { method: 'POST' }),
  getOne: (id: string) => authRequest<any>(`/service-requests/${id}`),
  negotiation: (id: string) => authRequest<any>(`/service-requests/${id}/negotiation`),
  cancel: (id: string) => authRequest<any>(`/service-requests/${id}`, { method: 'DELETE' }),
  setPrivacy: (id: string, isPublic: boolean) =>
    authRequest<any>(`/service-requests/${id}/privacy`, { method: 'PATCH', body: JSON.stringify({ isPublic }) }),
};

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

export const quotesApi = {
  open: () => authRequest<OpenOffer[]>('/quotes/open'),
  create: (data: {
    requestId: string;
    price: number;
    currency?: string;
    estimatedDuration?: string;
    proposedDate?: string;
    place?: string;
    description?: string;
    materials?: string;
    includedItems?: string[];
    excludedItems?: string[];
    expiresAt?: string;
    attachments?: { storageKey: string; fileName?: string }[];
  }) => authRequest<any>('/quotes', { method: 'POST', body: JSON.stringify(data) }),

  uploadAttachment: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return authRequest<{ storageKey: string; url: string; fileName: string; mimeType: string }>('/quotes/attachments', {
      method: 'POST',
      body: form,
      headers: {} as any,
    });
  },

  forRequest: (requestId: string) => authRequest<any[]>(`/service-requests/${requestId}/quotes`),
  accept: (id: string, revisionId?: string) =>
    authRequest<any>(`/quotes/${id}/accept`, {
      method: 'POST',
      ...(revisionId ? { body: JSON.stringify({ revisionId }) } : {}),
    }),
  reject: (id: string) => authRequest<any>(`/quotes/${id}/reject`, { method: 'POST' }),
  proposeRevision: (id: string, data: { price: number; message?: string; proposedDate?: string; estimatedDuration?: string }) =>
    authRequest<any>(`/quotes/${id}/revisions`, { method: 'POST', body: JSON.stringify(data) }),
  counterOffer: (id: string, data: { price: number; message?: string; proposedDate?: string; estimatedDuration?: string }) =>
    authRequest<any>(`/quotes/${id}/counter-offers`, { method: 'POST', body: JSON.stringify(data) }),
  acceptRevision: (id: string) => authRequest<any>(`/quote-revisions/${id}/accept`, { method: 'POST' }),
  rejectRevision: (id: string) => authRequest<any>(`/quote-revisions/${id}/reject`, { method: 'POST' }),
};

export const availabilityApi = {
  mine: () => authRequest<any>('/provider/availability'),
  setWeekly: (days: { dayOfWeek: number; startTime: string; endTime: string; isActive?: boolean }[]) =>
    authRequest<any>('/provider/availability/weekly', { method: 'PUT', body: JSON.stringify({ days }) }),
  setStatus: (status: 'AVAILABLE' | 'BUSY' | 'UNAVAILABLE') =>
    authRequest<any>('/provider/availability/status', { method: 'POST', body: JSON.stringify({ status }) }),
  addException: (data: { date: string; isAvailable: boolean; note?: string }) =>
    authRequest<any>('/provider/availability/exceptions', { method: 'POST', body: JSON.stringify(data) }),
  removeException: (id: string) => authRequest<any>(`/provider/availability/exceptions/${id}`, { method: 'DELETE' }),
  forProvider: (providerId: string) => request<any>(`/providers/${providerId}/availability`),
};

export type RegularEvery = 'WEEK' | 'TWO_WEEKS' | 'MONTH';

/** The same work with the same person, as a booking page shows it. */
export interface RegularBooking {
  id: string;
  every: RegularEvery;
  status: 'ASKED' | 'ACTIVE' | 'DECLINED' | 'ENDED';
  nextAt: string;
  nextBookingId: string | null;
  price: string;
  currency: string;
}

export interface RegularRow {
  id: string;
  every: RegularEvery;
  status: 'ASKED' | 'ACTIVE';
  nextAt: string;
  side: 'CLIENT' | 'PROVIDER';
  with: string;
  bookingId: string;
}

export const regularApi = {
  mine: () => authRequest<RegularRow[]>('/regular-bookings'),
  ask: (data: { bookingId: string; every: RegularEvery; startAt: string }) =>
    authRequest<{ id: string }>('/regular-bookings', { method: 'POST', body: JSON.stringify(data) }),
  answer: (id: string, yes: boolean) => authRequest<unknown>(`/regular-bookings/${id}/answer`, { method: 'POST', body: JSON.stringify({ yes }) }),
  stop: (id: string) => authRequest<unknown>(`/regular-bookings/${id}/stop`, { method: 'POST' }),
};

export const bookingsApi = {
  mineAsClient: () => authRequest<any[]>('/bookings/mine'),
  mineAsProvider: () => authRequest<any[]>('/bookings/provider/mine'),
  getOne: (id: string) => authRequest<any>(`/bookings/${id}`),
  updateStatus: (id: string, status: string, note?: string) =>
    authRequest<any>(`/bookings/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status, note }) }),
  onTheWay: (id: string, minutes: number) =>
    authRequest<any>(`/bookings/${id}/on-the-way`, { method: 'POST', body: JSON.stringify({ minutes }) }),
  arrived: (id: string) => authRequest<any>(`/bookings/${id}/arrived`, { method: 'POST' }),
  reschedule: (id: string, scheduledAt: string) =>
    authRequest<any>(`/bookings/${id}/reschedule`, { method: 'PATCH', body: JSON.stringify({ scheduledAt }) }),
};

export interface CustomerAssistServiceSuggestion {
  id: string;
  key: string;
  name: string;
  category: string;
  providerCount: number;
}

export interface CustomerAssistProviderSuggestion {
  id: string;
  businessName: string;
  city: string | null;
  rating: number;
  reviewCount: number;
  verified: boolean;
  avatarUrl: string | null;
}

export type CustomerAssistActionKind =
  | 'search'
  | 'become-provider'
  | 'bookings'
  | 'messages'
  | 'saved-searches'
  | 'disputes'
  | 'account'
  | 'prefill-request'
  | 'open-booking'
  | 'open-request'
  | 'open-offering'
  | 'send-quote'
  | 'toggle-availability';

export interface CustomerAssistAction {
  kind: CustomerAssistActionKind;
  label: string;
  href?: string;
  summary?: string;
  payload?: Record<string, unknown>;
  requiresConfirmation?: boolean;
}

export type CustomerAssistRole = 'GUEST' | 'CLIENT' | 'PROVIDER' | 'ADMIN';

export interface CustomerAssistResult {
  reply: string;
  language: 'en' | 'rw' | 'fr' | 'sw' | 'es';
  role: CustomerAssistRole;
  questions: string[];
  suggestions: {
    services: CustomerAssistServiceSuggestion[];
    providers: CustomerAssistProviderSuggestion[];
  };
  actions: CustomerAssistAction[];
  /** Offers to show as cards. Missing from an older API. */
  offerIds?: string[];
}

/**
 * "Ask BII Assistant" — marketplace navigation and tasks via plain-language
 * chat. Public endpoint: guests get the same routing help as members, and a
 * valid session additionally unlocks the caller's own live data. Uses
 * authRequest so the active workspace header (and token refresh) is applied
 * when signed in.
 */
type CustomerAssistChatOptions = {
  history?: { role: 'user' | 'assistant'; text: string }[];
  language?: string;
  conversationId?: string;
};

function customerAssistPayload(message: string, options?: CustomerAssistChatOptions) {
  return {
    message,
    history: options?.history,
    language: options?.language,
    conversationId: options?.conversationId,
    consentToProcess: true,
  };
}

export function customerAssistChat(
  message: string,
  options?: CustomerAssistChatOptions,
): Promise<CustomerAssistResult> {
  return authRequest<CustomerAssistResult>('/customer-assist/chat', {
    method: 'POST',
    body: JSON.stringify(customerAssistPayload(message, options)),
  });
}

export interface CustomerAssistStreamHandlers {
  /** Called for every visible reply fragment, in order. */
  onDelta?: (text: string) => void;
  /** Abort when the user stops or leaves; the server cancels the AI call. */
  signal?: AbortSignal;
}

/**
 * SSE variant of `chat` (POST /customer-assist/chat/stream). Resolves with the
 * same result shape once the structured answer is complete. If the deployment
 * predates the streaming route it transparently falls back to `chat`, so the
 * UI works against old and new APIs without a feature flag.
 */
export async function customerAssistChatStream(
  message: string,
  options: CustomerAssistChatOptions | undefined,
  handlers: CustomerAssistStreamHandlers = {},
): Promise<CustomerAssistResult> {
  const url = `${API_URL}/api/customer-assist/chat/stream`;
  const csrfToken = await ensureCsrfToken();
  const workspaceId = getActiveWorkspaceId();

  const send = () =>
    fetch(url, {
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
      signal: handlers.signal,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
        ...(workspaceId ? { 'x-workspace-id': workspaceId } : {}),
      },
      body: JSON.stringify(customerAssistPayload(message, options)),
    });

  let res: Response;
  try {
    res = await send();
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err;
    throw new ApiError(`Could not reach the server at ${API_URL}.`, 0);
  }

  // Same session-rotation behaviour as `request`: one refresh, then replay.
  if (res.status === 401 && isLoggedIn()) {
    try {
      await refreshTokens();
      res = await send();
    } catch {
      clearTokens();
      redirectToLogin();
    }
  }

  // An older API without the SSE route still works via the one-shot call.
  if (res.status === 404 || res.status === 405) return customerAssistChat(message, options);

  if (!res.ok) {
    const body = await res.json().catch(() => ({} as any));
    const text =
      typeof body?.message === 'string'
        ? body.message
        : Array.isArray(body?.message)
          ? body.message.join(', ')
          : 'The assistant is temporarily unavailable.';
    throw new ApiError(text, res.status);
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('text/event-stream') || !res.body) {
    const text = await res.text();
    try {
      return JSON.parse(text) as CustomerAssistResult;
    } catch {
      return customerAssistChat(message, options);
    }
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  const outcome: {
    final: CustomerAssistResult | null;
    error: string | null;
    sawDelta: boolean;
  } = { final: null, error: null, sawDelta: false };
  let buffer = '';

  const handleBlock = (block: string) => {
    let event = 'message';
    const data: string[] = [];
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith('event:')) event = line.slice(6).trim();
      else if (line.startsWith('data:')) data.push(line.slice(5).trim());
    }
    if (data.length === 0) return;
    let payload: any;
    try {
      payload = JSON.parse(data.join('\n'));
    } catch {
      return;
    }
    if (event === 'delta' && typeof payload?.text === 'string' && payload.text) {
      outcome.sawDelta = true;
      handlers.onDelta?.(payload.text);
    } else if (event === 'done' && payload) {
      outcome.final = payload as CustomerAssistResult;
    } else if (event === 'error') {
      outcome.error =
        typeof payload?.message === 'string' ? payload.message : 'The assistant is temporarily unavailable.';
    }
  };

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let index: number;
      while ((index = buffer.indexOf('\n\n')) !== -1) {
        const block = buffer.slice(0, index);
        buffer = buffer.slice(index + 2);
        if (block.trim()) handleBlock(block);
      }
    }
    buffer += decoder.decode();
    if (buffer.trim()) handleBlock(buffer);
  } finally {
    reader.releaseLock?.();
  }

  if (outcome.final) return outcome.final;
  if (outcome.error) throw new ApiError(outcome.error, 502);
  // The stream ended after partial text: retrying would duplicate what the
  // user already saw, so surface an interruption instead.
  if (outcome.sawDelta) throw new ApiError('The response was interrupted. Please try again.', 502);
  return customerAssistChat(message, options);
}

export const customerAssistApi = {
  chat: customerAssistChat,
  chatStream: customerAssistChatStream,
};


export interface NotificationQuery {
  limit?: number;
  category?: string;
  unreadOnly?: boolean;
  archived?: boolean;
  remindersOnly?: boolean;
}

export const notificationsApi = {
  list: (page = 1, query: NotificationQuery = {}) => {
    const params = new URLSearchParams({ page: String(page) });
    if (query.limit) params.set('limit', String(query.limit));
    if (query.category) params.set('category', query.category);
    if (query.unreadOnly) params.set('unreadOnly', 'true');
    if (query.archived) params.set('archived', 'true');
    if (query.remindersOnly) params.set('remindersOnly', 'true');
    return authRequest<any>(`/notifications?${params.toString()}`);
  },
  markRead: (id: string) => authRequest<any>(`/notifications/${id}/read`, { method: 'PATCH' }),
  trackClick: (id: string) => authRequest<any>(`/notifications/${id}/click`, { method: 'POST' }),
  markAllRead: () => authRequest<any>('/notifications/read-all', { method: 'PATCH' }),
  archive: (id: string) => authRequest<any>(`/notifications/${id}/archive`, { method: 'PATCH' }),
  remove: (id: string) => authRequest<any>(`/notifications/${id}`, { method: 'DELETE' }),
  getPreferences: () => authRequest<any[]>('/notifications/preferences'),
  updatePreference: (data: { category: string; inApp?: boolean; push?: boolean; email?: boolean; sms?: boolean; whatsapp?: boolean }) =>
    authRequest<any[]>('/notifications/preferences', { method: 'PATCH', body: JSON.stringify(data) }),
  getSettings: () => authRequest<any>('/notifications/settings'),
  updateSettings: (data: { quietHoursEnabled?: boolean; quietHoursStart?: string; quietHoursEnd?: string; notificationTimezone?: string; jobPhoneAlerts?: boolean }) =>
    authRequest<any>('/notifications/settings', { method: 'PATCH', body: JSON.stringify(data) }),
  getDeliveries: (userId?: string) =>
    authRequest<any>(`/notifications/admin/deliveries${userId ? `?userId=${encodeURIComponent(userId)}` : ''}`),
  getEngagementAnalytics: (days = 30) => authRequest<any>(`/notifications/admin/engagement?days=${days}`),
  getEngagementCampaigns: () => authRequest<any[]>('/notifications/admin/engagement-campaigns'),
  updateEngagementCampaign: (key: string, data: Record<string, unknown>) =>
    authRequest<any>(`/notifications/admin/engagement-campaigns/${encodeURIComponent(key)}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  getReminderMonitoring: () => authRequest<any>('/notifications/admin/reminders'),
  broadcast: (data: Record<string, unknown>) =>
    authRequest<any>('/notifications/admin/broadcast', { method: 'POST', body: JSON.stringify(data) }),
  getPushPublicKey: () => request<{ publicKey: string | null }>('/notifications/push-public-key'),
  registerPush: (data: { endpoint: string; p256dh: string; auth: string; userAgent?: string }) =>
    authRequest<any>('/notifications/push-subscriptions', { method: 'POST', body: JSON.stringify(data) }),
  removePush: (endpoint: string) =>
    authRequest<any>('/notifications/push-subscriptions', { method: 'DELETE', body: JSON.stringify({ endpoint }) }),
};

export const savedSearchesApi = {
  list: () => authRequest<any[]>('/saved-searches'),
  create: (data: { name: string; serviceId?: string; categoryId?: string; city?: string; verifiedOnly?: boolean; maxPrice?: number }) =>
    authRequest<any>('/saved-searches', { method: 'POST', body: JSON.stringify(data) }),
  remove: (id: string) => authRequest<any>(`/saved-searches/${id}`, { method: 'DELETE' }),
};

export interface MessageAttachmentRef {
  storageKey: string;
}

export interface UploadedMessageAttachment {
  storageKey: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
}

export const messagingApi = {
  conversations: () => authRequest<any[]>('/conversations'),
  conversation: (conversationId: string) => authRequest<any>(`/conversations/${conversationId}`),
  /** The chat about a request. Without `requestId`: the open job with this provider, or an error 409. */
  startConversation: (providerId: string, requestId?: string) =>
    authRequest<any>('/conversations', { method: 'POST', body: JSON.stringify({ providerId, requestId }) }),
  /** The client: did you hire this provider? Price and day only with a yes. */
  answerHire: (conversationId: string, answer: { hired: boolean; price?: number; doneOn?: string }) =>
    authRequest<{ ok: true }>(`/conversations/${conversationId}/hire`, { method: 'POST', body: JSON.stringify(answer) }),
  /** The provider: did you do this job? */
  confirmHire: (conversationId: string, yes: boolean) =>
    authRequest<{ bookingId: string | null }>(`/conversations/${conversationId}/hire/confirm`, { method: 'POST', body: JSON.stringify({ yes }) }),
  /** Everything that changed since the cursor; without one, the latest messages. */
  updates: (conversationId: string, since?: string) =>
    authRequest<{ cursor: string; reset: boolean; partnerLastReadAt: string | null; messages: any[] }>(
      `/conversations/${conversationId}/updates${since ? `?since=${encodeURIComponent(since)}` : ''}`,
    ),
  olderMessages: (conversationId: string, before: string) =>
    authRequest<any[]>(`/conversations/${conversationId}/messages?limit=50&before=${encodeURIComponent(before)}`),
  editMessage: (conversationId: string, messageId: string, body: string) =>
    authRequest<any>(`/conversations/${conversationId}/messages/${messageId}`, {
      method: 'PATCH',
      body: JSON.stringify({ body }),
    }),
  deleteMessage: (conversationId: string, messageId: string) =>
    authRequest<any>(`/conversations/${conversationId}/messages/${messageId}`, { method: 'DELETE' }),
  react: (conversationId: string, messageId: string, emoji: string | null) =>
    authRequest<any>(`/conversations/${conversationId}/messages/${messageId}/reaction`, {
      method: 'PUT',
      body: JSON.stringify(emoji ? { emoji } : {}),
    }),
  messages: (conversationId: string) => authRequest<any[]>(`/conversations/${conversationId}/messages`),
  uploadAttachment: (conversationId: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return authRequest<UploadedMessageAttachment>(`/conversations/${conversationId}/attachments`, {
      method: 'POST',
      body: form,
    });
  },
  send: (
    conversationId: string,
    message: {
      body?: string;
      attachments?: MessageAttachmentRef[];
      clientMessageId?: string;
      replyToId?: string;
      location?: { latitude: number; longitude: number; label?: string };
    },
  ) =>
    authRequest<any>(`/conversations/${conversationId}/messages`, {
      method: 'POST',
      body: JSON.stringify(message),
    }),
  // Connect For Me: translation keeps the original message untouched; these
  // endpoints only return an extra rendering plus optional drafting help.
  translateMessage: (conversationId: string, messageId: string, targetLanguage: string) =>
    authRequest<{
      messageId: string;
      originalText: string;
      translatedText: string;
      sourceLanguage: string | null;
      targetLanguage: string;
      provider: string;
      cached: boolean;
    }>(`/conversations/${conversationId}/messages/${messageId}/translate`, {
      method: 'POST',
      body: JSON.stringify({ consentToProcess: true, targetLanguage }),
    }),
  assist: (
    conversationId: string,
    data: { mode: 'suggest-reply' | 'summary' | 'clarify'; language?: string; tone?: string },
  ) =>
    authRequest<{
      mode: 'suggest-reply' | 'summary' | 'clarify';
      draft?: string;
      notes?: string;
      summary?: string;
      points?: string[];
      openQuestions?: string[];
      nextSteps?: string[];
      questions?: string[];
      provider: string;
      model: string;
    }>(`/conversations/${conversationId}/assist`, {
      method: 'POST',
      body: JSON.stringify({ consentToProcess: true, ...data }),
    }),
  markRead: (conversationId: string) =>
    authRequest<any>(`/conversations/${conversationId}/read`, { method: 'PATCH' }),
};

export const verificationApi = {
  myStatus: () => authRequest<any>('/provider/verification'),
  uploadDocument: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return authRequest<{ storageKey: string; mimeType: string; sizeBytes: number; originalName: string }>(
      '/provider/verification/documents',
      { method: 'POST', body: form, headers: {} as any },
    );
  },
  submit: (data: {
    type: 'IDENTITY' | 'BUSINESS' | 'SERVICE';
    serviceOfferingId?: string;
    legalName?: string;
    referenceNumber?: string;
    note?: string;
    documents: { storageKey: string; documentType: string }[];
  }) => authRequest<any>('/provider/verification', { method: 'POST', body: JSON.stringify(data) }),
};

export const contactVerificationApi = {
  // Phone verification no longer exists: a phone number is an optional
  // profile detail. The API rejects PHONE outright.
  request: (channel: 'EMAIL') =>
    authRequest<{ sent: boolean; expiresInMinutes: number }>('/verification/contact/request', {
      method: 'POST',
      body: JSON.stringify({ channel }),
    }),
  confirm: (channel: 'EMAIL', code: string) =>
    authRequest<{ verified: boolean }>('/verification/contact/confirm', {
      method: 'POST',
      body: JSON.stringify({ channel, code }),
    }),
};

export const adminVerificationApi = {
  queue: (params: { status?: string; type?: string; page?: number } = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => v != null && qs.set(k, String(v)));
    return authRequest<any>(`/admin/verifications?${qs.toString()}`);
  },
  getOne: (id: string) => authRequest<any>(`/admin/verifications/${id}`),
  approve: (id: string, data: { validityMonths?: number; note?: string } = {}) =>
    authRequest<any>(`/admin/verifications/${id}/approve`, { method: 'POST', body: JSON.stringify(data) }),
  reject: (id: string, reason: string) =>
    authRequest<any>(`/admin/verifications/${id}/reject`, { method: 'POST', body: JSON.stringify({ reason }) }),
  suspend: (id: string, reason: string) =>
    authRequest<any>(`/admin/verifications/${id}/suspend`, { method: 'POST', body: JSON.stringify({ reason }) }),
  reinstate: (id: string, note?: string) =>
    authRequest<any>(`/admin/verifications/${id}/reinstate`, { method: 'POST', body: JSON.stringify({ note }) }),
};

export const reviewsApi = {
  forProvider: (providerId: string, params: Record<string, string | number | boolean | undefined> = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => v !== undefined && qs.set(k, String(v)));
    return request<any>(`/providers/${providerId}/reviews?${qs.toString()}`);
  },
  summary: (providerId: string) => request<any>(`/providers/${providerId}/reviews/summary`),
  forBooking: (bookingId: string) => authRequest<any>(`/bookings/${bookingId}/review`),
  create: (
    bookingId: string,
    data: {
      rating: number;
      qualityRating?: number;
      communicationRating?: number;
      professionalismRating?: number;
      valueRating?: number;
      comment?: string;
      photoKeys?: string[];
    },
  ) => authRequest<any>(`/bookings/${bookingId}/reviews`, { method: 'POST', body: JSON.stringify(data) }),
  uploadPhoto: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return authRequest<{ storageKey: string; url: string }>('/reviews/photos', { method: 'POST', body: form, headers: {} as any });
  },
  respond: (reviewId: string, text: string) =>
    authRequest<any>(`/reviews/${reviewId}/response`, { method: 'POST', body: JSON.stringify({ text }) }),
  mine: (params: { unanswered?: boolean; page?: number } = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => v != null && qs.set(k, String(v)));
    return authRequest<any>(`/provider/reviews?${qs.toString()}`);
  },
};

export const reportsApi = {
  create: (data: { targetType: string; targetId: string; category: string; reason: string; details?: string }) =>
    authRequest<any>('/reports', { method: 'POST', body: JSON.stringify(data) }),
  mine: () => authRequest<any[]>('/reports/mine'),
};

export const trustReportsApi = {
  mine: () =>
    authRequest<{
      id: string;
      category: string;
      description: string;
      status: string;
      resolution: string | null;
      createdAt: string;
      resolvedAt: string | null;
      reportedUser: { id: string; firstName: string; lastName: string };
    }[]>('/trust/reports/mine'),
  reportProvider: (providerId: string, data: { category: string; description: string }) =>
    authRequest<any>(`/trust/reports/providers/${encodeURIComponent(providerId)}`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
};

export const adminReportsApi = {
  list: (params: { status?: string; category?: string; page?: number } = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => v != null && qs.set(k, String(v)));
    return authRequest<any>(`/reports?${qs.toString()}`);
  },
  getOne: (id: string) => authRequest<any>(`/reports/${id}`),
  assign: (id: string) => authRequest<any>(`/reports/${id}/assign`, { method: 'PATCH' }),
  resolve: (id: string, data: { resolution?: string; dismiss?: boolean }) =>
    authRequest<any>(`/reports/${id}/resolve`, { method: 'PATCH', body: JSON.stringify(data) }),
};

export const adminReviewsApi = {
  flagged: (page = 1) => authRequest<any>(`/admin/reviews/flagged?page=${page}`),
  hide: (id: string, reason: string) => authRequest<any>(`/admin/reviews/${id}/hide`, { method: 'POST', body: JSON.stringify({ reason }) }),
  restore: (id: string) => authRequest<any>(`/admin/reviews/${id}/restore`, { method: 'POST' }),
};

export const disputesApi = {
  create: (data: { bookingId: string; category: string; reason: string; details?: string }) =>
    authRequest<any>('/disputes', { method: 'POST', body: JSON.stringify(data) }),
  mine: () => authRequest<any[]>('/disputes/mine'),
  getOne: (id: string) => authRequest<any>(`/disputes/${id}`),
  addMessage: (id: string, body: string) =>
    authRequest<any>(`/disputes/${id}/messages`, { method: 'POST', body: JSON.stringify({ body }) }),
  addEvidence: (id: string, file: File, description?: string) => {
    const form = new FormData();
    form.append('file', file);
    if (description) form.append('description', description);
    return authRequest<any>(`/disputes/${id}/evidence`, { method: 'POST', body: form, headers: {} as any });
  },
};

export const adminDisputesApi = {
  list: (status?: string, page = 1) =>
    authRequest<any>(`/disputes?${status ? `status=${status}&` : ''}page=${page}`),
  review: (id: string) => authRequest<any>(`/disputes/${id}/review`, { method: 'PATCH' }),
  resolve: (id: string, data: { outcome: 'RESOLVED' | 'REJECTED'; resolutionType: string; resolution?: string }) =>
    authRequest<any>(`/disputes/${id}/resolve`, { method: 'PATCH', body: JSON.stringify(data) }),
};

export const favoritesApi = {
  list: () => authRequest<any[]>('/favorites'),
  add: (providerId: string) => authRequest<any>(`/favorites/${providerId}`, { method: 'POST' }),
  remove: (providerId: string) => authRequest<any>(`/favorites/${providerId}`, { method: 'DELETE' }),
};

export type GoogleOnboardingRequired = {
  requiresOnboarding: true;
  code: 'GOOGLE_ONBOARDING_REQUIRED';
  onboardingToken: string;
  email: string;
  firstName?: string;
  lastName?: string;
};

export type GoogleLinkStatus = {
  linked: boolean;
  googleEmail: string | null;
  hasPassword: boolean;
};

export const authApi = {
  register: (data: {
    email?: string;
    password: string;
    firstName: string;
    lastName: string;
    role: 'CLIENT' | 'PROVIDER';
    termsAccepted: true;
    termsVersion: string;
    phone?: string;
    countryCode?: string;
  }) => request<AuthTokens>('/auth/register', { method: 'POST', body: JSON.stringify(data) }),

  login: (data: AccountContact & { password: string }) =>
    request<AuthTokens>('/auth/login', { method: 'POST', body: JSON.stringify(data) }),

  /** The second step of an admin login. */
  adminCode: (data: { challenge: string; code: string }) =>
    request<AuthTokens>('/auth/admin-code', { method: 'POST', body: JSON.stringify(data) }),

  google: (data: {
    idToken: string;
    role?: 'CLIENT' | 'PROVIDER';
    termsAccepted?: true;
    termsVersion?: string;
    countryCode?: string;
  }) => request<AuthTokens | GoogleOnboardingRequired>('/auth/google', { method: 'POST', body: JSON.stringify(data) }),

  googleLink: (data: { idToken: string; password: string }) =>
    request<AuthTokens>('/auth/google/link', { method: 'POST', body: JSON.stringify(data) }),

  googleStatus: () => authRequest<GoogleLinkStatus>('/auth/google/status'),

  googleConnect: (data: { idToken: string }) =>
    authRequest<GoogleLinkStatus>('/auth/google/connect', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  googleDisconnect: (data: { password?: string }) =>
    authRequest<GoogleLinkStatus>('/auth/google/disconnect', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  googleComplete: (data: { onboardingToken: string; role: 'CLIENT' | 'PROVIDER'; termsAccepted: true; termsVersion: string; countryCode?: string }) =>
    request<AuthTokens>('/auth/google/complete', { method: 'POST', body: JSON.stringify(data) }),

  // Revokes the refresh token server-side. The API reads it from the HttpOnly
  // cookie; clearing the local session hint is handled by the caller so a
  // failed revoke never leaves the user stuck in a half-signed-out state.
  logout: () => authRequest<{ success: boolean }>('/auth/logout', { method: 'POST' }),

  refresh: () => request<AuthTokens>('/auth/refresh', { method: 'POST' }),

  // Unauthenticated on purpose: the caller has lost their password. The API
  // answers identically for known and unknown addresses, so the UI must not
  // try to infer anything from this response either.
  requestPasswordReset: (contact: AccountContact) =>
    request<{ success: boolean; message: string; sms?: boolean }>('/auth/password-reset/request', {
      method: 'POST',
      body: JSON.stringify(contact),
    }),

  // Consumes the code. Note this does NOT log the user in: the reset
  // revokes their refresh tokens server-side, so they log in again with the
  // new password.
  resetPassword: (contact: AccountContact, token: string, newPassword: string) =>
    request<{ success: boolean }>('/auth/password-reset/confirm', {
      method: 'POST',
      body: JSON.stringify({ ...contact, token, newPassword }),
    }),
};

export interface PastClientWords {
  id: string;
  name: string;
  work: string;
  comment: string;
  wroteAt: string;
}
export interface MyPastClients {
  left: number;
  items: { id: string; name: string; status: 'INVITED' | 'WAITING' | 'SHOWN' | 'REFUSED'; comment: string | null; link: string | null }[];
}
export interface AdminPastClient extends PastClientWords {
  phone: string | null;
  status: 'WAITING' | 'SHOWN' | 'REFUSED';
  provider: { id: string; userId: string; businessName: string };
}

/** Words from people who hired a provider before the platform. */
export interface JobAlert {
  state: 'OPEN' | 'PRICED' | 'DECLINED' | 'CLOSED';
  service: string;
  title: string;
  description: string;
  area: string;
  day: string | null;
  time: string | null;
  budgetMin: number | null;
  budgetMax: number | null;
  currency: string;
  photos: number;
  requestId: string;
}

/** A job sent to a provider's phone. The word in the link is the only key. */
export const jobAlertsApi = {
  open: (token: string) => request<JobAlert>(`/job-alerts/${encodeURIComponent(token)}`),
  accept: (token: string, price: number) => request<JobAlert>(`/job-alerts/${encodeURIComponent(token)}/accept`, { method: 'POST', body: JSON.stringify({ price }) }),
  decline: (token: string) => request<JobAlert>(`/job-alerts/${encodeURIComponent(token)}/decline`, { method: 'POST' }),
  stop: (token: string) => request<{ ok: boolean }>(`/job-alerts/${encodeURIComponent(token)}/stop`, { method: 'POST' }),
};

export const pastClientsApi = {
  shown: (providerId: string) => request<PastClientWords[]>(`/providers/${providerId}/past-clients`),
  open: (token: string) => request<{ providerName: string; name: string | null; done: boolean }>(`/past-client/${encodeURIComponent(token)}`),
  write: (token: string, data: { name: string; phone: string; work: string; comment: string }) =>
    request<{ ok: boolean }>(`/past-client/${encodeURIComponent(token)}`, { method: 'POST', body: JSON.stringify(data) }),
  mine: () => authRequest<MyPastClients>('/provider/past-clients'),
  invite: (name: string) => authRequest<{ id: string; link: string }>('/provider/past-clients', { method: 'POST', body: JSON.stringify({ name }) }),
  cancel: (id: string) => authRequest<{ ok: boolean }>(`/provider/past-clients/${id}`, { method: 'DELETE' }),
  adminList: (decided: boolean) => authRequest<AdminPastClient[]>(`/admin/past-clients${decided ? '?decided=1' : ''}`),
  decide: (id: string, status: 'SHOWN' | 'REFUSED') =>
    authRequest<{ ok: boolean }>(`/admin/past-clients/${id}`, { method: 'POST', body: JSON.stringify({ status }) }),
};

export interface Fault {
  id: string;
  source: 'WEB' | 'APP' | 'API';
  message: string;
  page: string | null;
  stack: string | null;
  device: string | null;
  count: number;
  firstAt: string;
  lastAt: string;
}

export type AssistantOverview = {
  days: number;
  connected: { name: string; customers: number }[];
  requests: number;
  bookings: number;
  cancelled: number;
  tools: { tool: string; calls: number; refused: number; failed: number }[];
  latest: (AssistantConnection & { user: { id: string; firstName: string; lastName: string } })[];
};

export const adminAssistantsApi = {
  overview: () => authRequest<AssistantOverview>('/admin/assistants'),
  end: (id: string) => authRequest<{ success: boolean }>(`/admin/assistants/${id}`, { method: 'DELETE' }),
};

export const faultsApi = {
  list: (fixed: boolean) => authRequest<Fault[]>(`/admin/faults${fixed ? '?fixed=1' : ''}`),
  setFixed: (id: string, fixed: boolean) => authRequest<{ ok: boolean }>(`/admin/faults/${id}/fixed`, { method: fixed ? 'PUT' : 'DELETE' }),
};

/** Photos of finished work. */
export const ideasApi = {
  list: (category: string, page: number) =>
    request<IdeaList>(`/ideas?${new URLSearchParams({ limit: '24', page: String(page), ...(category ? { category } : {}) })}`),
};

/** A business on Google Maps that is not on our platform. Google does not let us keep it: show it, never store it. */
export interface GoogleBusiness {
  id: string;
  name: string;
  address: string;
  url: string;
}

export interface FoundOnGoogle {
  items: GoogleBusiness[];
  /** The same search in Google Maps. */
  mapsUrl?: string | null;
}

export interface GoogleBusinessSearch {
  q?: string;
  serviceId?: string;
  categoryId?: string;
  lat?: number;
  lng?: number;
}

export const googleBusinessesApi = {
  find: (search: GoogleBusinessSearch) => {
    const params = new URLSearchParams();
    for (const key of ['q', 'serviceId', 'categoryId'] as const) if (search[key]) params.set(key, search[key]!.slice(0, 200));
    // About a kilometre is enough to find who is near.
    if (search.lat != null && search.lng != null) {
      params.set('lat', search.lat.toFixed(2));
      params.set('lng', search.lng.toFixed(2));
    }
    return request<FoundOnGoogle>(`/search/google-businesses?${params}`);
  },
};

export interface FindSomeoneRequest {
  id: string;
  need: string;
  place: string;
  name: string | null;
  phone: string;
  status: 'NEW' | 'LOOKING' | 'FOUND' | 'CLOSED';
  note: string | null;
  createdAt: string;
}

type AdvertStep = 'visitors' | 'searched' | 'foundNobody' | 'askedUs' | 'clients' | 'providers' | 'requests' | 'priced' | 'booked';
export interface AdvertResults {
  since: string;
  rows: ({ source: string | null; campaign: string | null } & Record<AdvertStep, number>)[];
  missing: { words: string; people: number }[];
}

export const growthApi = {
  findSomeone: (data: { need: string; place: string; phone: string; website?: string; sessionId?: string; googlePlaceId?: string }) =>
    request<{ ok: boolean }>('/find-someone', { method: 'POST', body: JSON.stringify(data) }),
  peopleToFind: (done: boolean) => authRequest<FindSomeoneRequest[]>(`/admin/find-someone${done ? '?done=1' : ''}`),
  changePersonToFind: (id: string, data: { status?: FindSomeoneRequest['status']; note?: string }) =>
    authRequest<any>(`/admin/find-someone/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  removePersonToFind: (id: string) => authRequest<any>(`/admin/find-someone/${id}`, { method: 'DELETE' }),
  advertResults: (days: number) => authRequest<AdvertResults>(`/admin/advert-results?days=${days}`),
  launchRegions: () => request<any>('/launch-regions'),
  joinWaitlist: (data: { email?: string; countryCode: string; city: string; role: 'customer' | 'provider' }) =>
    request<any>('/waitlist', { method: 'POST', body: JSON.stringify(data) }),
  track: (data: any) => request<any>('/analytics-events', { method: 'POST', body: JSON.stringify(data) }).catch(()=>null),
  trackReferral: (code: string) =>
    authRequest<any>('/referrals/track', { method: 'POST', body: JSON.stringify({ code }) }).catch(() => null),
  referralCode: () => authRequest<any>('/referrals/me/code', { method: 'POST' }),
  referralStats: () => authRequest<any>('/referrals/me/stats'),
};

export type PromiseReason = 'NO_SHOW' | 'CANCELLED' | 'BAD_WORK';
export type PromiseStatus = 'NEW' | 'WORKING' | 'HELPED' | 'CLOSED';
export interface PromiseState {
  /** What the client can ask for today; empty when it is too early, too late or already asked. */
  reasons: PromiseReason[];
  claim: { reason: PromiseReason; status: PromiseStatus; createdAt: string } | null;
}
type Contact = { phone: string | null; email: string | null };
export interface AdminPromise {
  id: string;
  reason: PromiseReason;
  note: string | null;
  status: PromiseStatus;
  adminNote: string | null;
  createdAt: string;
  timesForProvider: number;
  booking: {
    id: string;
    scheduledAt: string | null;
    agreedPrice: string;
    currency: string;
    client: { user: Contact & { firstName: string; lastName: string } };
    provider: { id: string; businessName: string; user: Contact };
    serviceRequest: { title: string; locationNote: string | null; preferredDate: string | null; service: { id: string; name: string } | null };
  };
}

export const promiseApi = {
  find: (bookingId: string) => authRequest<PromiseState>(`/bookings/${bookingId}/promise`),
  ask: (bookingId: string, data: { reason: PromiseReason; note?: string }) =>
    authRequest<PromiseState>(`/bookings/${bookingId}/promise`, { method: 'POST', body: JSON.stringify(data) }),
  list: (done: boolean) => authRequest<AdminPromise[]>(`/admin/promises${done ? '?done=1' : ''}`),
  change: (id: string, data: { status?: PromiseStatus; adminNote?: string }) =>
    authRequest<any>(`/admin/promises/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
};

export type GuideUnit = 'JOB' | 'HOUR' | 'DAY' | 'MONTH' | 'PERSON';
export interface GuidePrice {
  serviceId: string;
  name: string;
  category: { slug: string; name: string };
  unit: GuideUnit;
  low: number;
  high: number;
  currency: string;
  withoutParts: boolean;
  checkedAt: string;
}
type PriceSpread = { count: number; low: number; middle: number; high: number } | null;
export interface AdminGuideService {
  id: string;
  name: string;
  category: { name: string };
  price: (Pick<GuidePrice, 'unit' | 'low' | 'high' | 'withoutParts' | 'checkedAt'> & { published: boolean }) | null;
  asked: PriceSpread;
  agreed: PriceSpread;
}

export const priceGuideApi = {
  published: () => request<GuidePrice[]>('/price-guide'),
  list: () => authRequest<AdminGuideService[]>('/admin/price-guide'),
  save: (serviceId: string, data: Pick<GuidePrice, 'unit' | 'low' | 'high' | 'withoutParts'> & { published: boolean }) =>
    authRequest<any>(`/admin/price-guide/${serviceId}`, { method: 'PUT', body: JSON.stringify(data) }),
  remove: (serviceId: string) => authRequest<any>(`/admin/price-guide/${serviceId}`, { method: 'DELETE' }),
};
