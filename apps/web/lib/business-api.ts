import { authRequest, downloadFile, type PlanRule, type WorkspaceType } from './api';

export interface BusinessRules {
  planName: string;
  type: WorkspaceType;
  rules: (PlanRule & { used: number | null })[];
}

export interface SavedOffer {
  id: string;
  name: string;
  price: number | null;
  estimatedDuration: string | null;
  description: string | null;
  materials: string | null;
  includedItems: string[];
  excludedItems: string[];
}
export type SavedOfferInput = {
  name: string;
  price?: number;
  estimatedDuration?: string;
  description?: string;
  materials?: string;
  includedItems?: string[];
  excludedItems?: string[];
};

export interface Branch {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  _count: { members: number; bookings: number };
}
export type BranchInput = { name: string; address?: string; phone?: string };

export interface Customer {
  clientId: string;
  name: string;
  avatarUrl: string | null;
  bookings: number;
  finished: number;
  totalRwf: number;
  lastBookedAt: string;
}
export interface CustomerDetail {
  clientId: string;
  name: string;
  avatarUrl: string | null;
  contact: { phone: string | null; email: string | null } | null;
  conversationId: string | null;
  bookings: {
    id: string;
    status: string;
    agreedPrice: number;
    currency: string;
    title: string;
    scheduledAt: string | null;
    createdAt: string;
    review: { rating: number; comment: string | null } | null;
  }[];
  notes: { id: string; body: string; createdAt: string; author: string }[];
}

export interface CalendarJob {
  id: string;
  kind: 'BOOKING' | 'AGENCY_JOB';
  bookingId: string | null;
  title: string;
  status: string;
  startsAt: string | null;
  timeKnown: boolean;
  minutes: number;
  minutesAreGuess: boolean;
  person: { id: string; name: string } | null;
  branchId: string | null;
  place: string | null;
  clash: boolean;
}
export interface TeamCalendar {
  jobs: CalendarJob[];
  withoutDate: CalendarJob[];
  people: { id: string; name: string; branchId: string | null }[];
  branches: { id: string; name: string }[];
  closedDays: string[];
}

interface ReportRow {
  name: string;
  jobs: number;
  value: number;
  share: number;
}
export interface MonthlyReport {
  month: string;
  requests: number;
  offers: number;
  accepted: number;
  cancelled: number;
  finished: number;
  otherCurrencies: number;
  value: number;
  paid: number;
  waiting: number;
  byService: ReportRow[];
  byBranch: ReportRow[] | null;
  byPerson: ReportRow[] | null;
  commission: { clientTotal: number; providerTotal: number; kept: number; stillToPay: number } | null;
  canExport: boolean;
}

export interface ManagedProvider {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  state: 'CONNECTED' | 'INVITED' | 'DECLINED' | 'NO_EMAIL';
  provider: { id: string; businessName: string; verificationStatus: string; availabilityStatus: string } | null;
  openJobs: number;
  results: {
    passed: number;
    acceptedPercent: number | null;
    finished: number;
    onTimePercent: number | null;
    rating: number | null;
  } | null;
}

export interface PassedJob {
  id: string;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED';
  providerShare: number | null;
  note: string | null;
  declineReason: string | null;
  finishedAt: string | null;
  providerPaidAt: string | null;
  createdAt: string;
  provider: { id: string; businessName: string; phone: string | null };
}

export interface AgencyJob {
  id: string;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED';
  bookingStatus: string;
  title: string;
  service: string;
  description: string;
  note: string | null;
  share: number | null;
  currency: string;
  scheduledAt: string | null;
  preferredTime: string | null;
  city: string | null;
  address: { line: string | null; note: string | null; latitude: number | null; longitude: number | null } | null;
  clientFirstName: string | null;
  agencyName: string;
  agencyPhone: string | null;
  finishedAt: string | null;
  paidAt: string | null;
}
export interface AgencyJobs {
  emailVerified: boolean;
  invitations: { id: string; agencyName: string; agencyId: string; verified: boolean }[];
  agency: { name: string; phone: string | null } | null;
  jobs: AgencyJob[];
}

const send = <T>(path: string, method: 'POST' | 'PATCH' | 'DELETE', body?: unknown) =>
  authRequest<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });

/** Tools for running a business. The API checks role, provider type and plan on every call. */
export const businessApi = {
  rules: (ws: string) => authRequest<BusinessRules>(`/workspaces/${ws}/rules`),

  savedOffers: (ws: string) => authRequest<SavedOffer[]>(`/workspaces/${ws}/saved-offers`),
  createOffer: (ws: string, data: SavedOfferInput) => send<SavedOffer>(`/workspaces/${ws}/saved-offers`, 'POST', data),
  updateOffer: (ws: string, id: string, data: SavedOfferInput) => send<SavedOffer>(`/workspaces/${ws}/saved-offers/${id}`, 'PATCH', data),
  deleteOffer: (ws: string, id: string) => send(`/workspaces/${ws}/saved-offers/${id}`, 'DELETE'),

  branches: (ws: string) => authRequest<Branch[]>(`/workspaces/${ws}/branches`),
  createBranch: (ws: string, data: BranchInput) => send<Branch>(`/workspaces/${ws}/branches`, 'POST', data),
  updateBranch: (ws: string, id: string, data: BranchInput) => send<Branch>(`/workspaces/${ws}/branches/${id}`, 'PATCH', data),
  deleteBranch: (ws: string, id: string) => send(`/workspaces/${ws}/branches/${id}`, 'DELETE'),
  setMemberBranch: (ws: string, membershipId: string, branchId: string | null) =>
    send(`/workspaces/${ws}/members/${membershipId}/branch`, 'PATCH', { branchId }),

  customers: (ws: string, search: string, page: number) =>
    authRequest<{ page: number; hasMore: boolean; items: Customer[] }>(
      `/workspaces/${ws}/customers?${new URLSearchParams({ search, page: String(page) })}`,
    ),
  customer: (ws: string, clientId: string) => authRequest<CustomerDetail>(`/workspaces/${ws}/customers/${clientId}`),
  addNote: (ws: string, clientId: string, body: string) => send(`/workspaces/${ws}/customers/${clientId}/notes`, 'POST', { body }),
  deleteNote: (ws: string, id: string) => send(`/workspaces/${ws}/customer-notes/${id}`, 'DELETE'),

  calendar: (ws: string, from: Date, to: Date) =>
    authRequest<TeamCalendar>(`/workspaces/${ws}/calendar?${new URLSearchParams({ from: from.toISOString(), to: to.toISOString() })}`),
  planBooking: (ws: string, bookingId: string, data: { branchId?: string | null; expectedMinutes?: number | null; clientPaid?: boolean }) =>
    send(`/workspaces/${ws}/bookings/${bookingId}/plan`, 'PATCH', data),

  report: (ws: string, month: string) => authRequest<MonthlyReport>(`/workspaces/${ws}/report?month=${month}`),
  downloadReport: (ws: string, month: string) => downloadFile(`/workspaces/${ws}/report.csv?month=${month}`, `report-${month}.csv`),

  managedProviders: (ws: string) =>
    authRequest<{ showResults: boolean; items: ManagedProvider[] }>(`/workspaces/${ws}/managed-providers`),
  inviteProvider: (ws: string, data: { email: string; name?: string; phone?: string }) =>
    send<{ id: string; emailSent: boolean }>(`/workspaces/${ws}/managed-providers`, 'POST', data),
  removeProvider: (ws: string, id: string) => send(`/workspaces/${ws}/managed-providers/${id}`, 'DELETE'),

  passedJobs: (ws: string, bookingId: string) => authRequest<PassedJob[]>(`/workspaces/${ws}/bookings/${bookingId}/passed`),
  passJob: (ws: string, bookingId: string, data: { managedProviderId: string; providerShare?: number; note?: string }) =>
    send<{ id: string }>(`/workspaces/${ws}/bookings/${bookingId}/passed`, 'POST', data),
  takeBack: (ws: string, id: string) => send(`/workspaces/${ws}/passed-jobs/${id}`, 'DELETE'),
  setProviderPaid: (ws: string, id: string, paid: boolean) => send(`/workspaces/${ws}/passed-jobs/${id}/paid`, 'PATCH', { paid }),

  agencyJobs: (ws: string) => authRequest<AgencyJobs>(`/workspaces/${ws}/agency-jobs`),
  answerInvitation: (ws: string, id: string, accept: boolean) => send(`/workspaces/${ws}/agency-invitations/${id}/answer`, 'POST', { accept }),
  leaveAgency: (ws: string) => send(`/workspaces/${ws}/agency/leave`, 'POST'),
  answerJob: (ws: string, id: string, accept: boolean, reason?: string) =>
    send(`/workspaces/${ws}/agency-jobs/${id}/answer`, 'POST', { accept, reason }),
  finishJob: (ws: string, id: string) => send(`/workspaces/${ws}/agency-jobs/${id}/finish`, 'POST'),

  quotePdf: (id: string) => downloadFile(`/quotes/${id}/pdf`, `offer-${id.slice(0, 8)}.pdf`),
  bookingPdf: (id: string) => downloadFile(`/bookings/${id}/pdf`, `job-${id.slice(0, 8)}.pdf`),
};
