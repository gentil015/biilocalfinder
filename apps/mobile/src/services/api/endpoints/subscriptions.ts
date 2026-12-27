import { apiRequest } from '../client';

export interface SubscriptionEntitlement {
  id: string;
  featureKey: string;
  enabled: boolean;
  numericValue: number | null;
  textValue: string | null;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  slug: string;
  workspaceType?: string;
  description: string | null;
  price: number | string;
  currency: string;
  billingInterval: string;
  isActive: boolean;
  isDefault: boolean;
  displayOrder: number;
  maxServices: number | null;
  maxPortfolioImages?: number | null;
  maxPortfolioVideos?: number | null;
  entitlements: SubscriptionEntitlement[];
  features?: Record<string, unknown> | null;
  rules?: { key: string; kind: 'limit' | 'switch'; allowed: boolean; limit: number | null }[];
}

export interface ProviderSubscription {
  id: string;
  status: 'ACTIVE' | 'PENDING' | 'EXPIRED' | 'CANCELLED' | 'SUSPENDED' | 'PAST_DUE' | 'TRIALING';
  startDate: string;
  endDate: string | null;
  renewalDate: string | null;
  plan: SubscriptionPlan;
}

export interface SubscriptionUsage {
  plan: SubscriptionPlan;
  publishedServices: number;
  remainingServiceSlots: number | null;
  maxActiveServices: number | null;
  portfolioImages: number;
  maxPortfolioImages: number | null;
  remainingPortfolioImageSlots: number | null;
  portfolioVideos: number;
  maxPortfolioVideos: number | null;
  remainingPortfolioVideoSlots: number | null;
}

export interface SubscriptionHistoryItem {
  id: string;
  action: string;
  reason: string | null;
  effectiveAt: string;
  previousPlan: SubscriptionPlan | null;
  newPlan: SubscriptionPlan;
}

export interface PaymentTransaction {
  id: string;
  merchantReference: string | null;
  transactionReference: string | null;
  amount: number | string;
  currency: string;
  paymentProvider: string;
  paymentStatus: 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'REFUNDED';
  paidAt: string | null;
  failureReason: string | null;
  createdAt: string;
  plan: SubscriptionPlan;
}

export const subscriptionsApi = {
  plans: (workspaceType?: string) =>
    apiRequest<SubscriptionPlan[]>(`/subscriptions/plans${workspaceType ? `?providerType=${encodeURIComponent(workspaceType)}` : ''}`),
  paymentAvailability: () => apiRequest<{ enabled: boolean }>('/payments/availability'),
  me: () => apiRequest<ProviderSubscription>('/subscriptions/me'),
  usage: () => apiRequest<SubscriptionUsage>('/subscriptions/me/usage'),
  history: () => apiRequest<SubscriptionHistoryItem[]>('/subscriptions/me/history'),
  upgrade: (planId: string) =>
    apiRequest<{ plan: SubscriptionPlan }>('/subscriptions/upgrade', {
      method: 'POST',
      body: JSON.stringify({ planId }),
    }),
  downgrade: (planId: string) =>
    apiRequest<{ requestedPlan: SubscriptionPlan; effectiveAt: string | null }>('/subscriptions/downgrade', {
      method: 'POST',
      body: JSON.stringify({ planId }),
    }),
  renew: () => apiRequest<{ transactionId: string; checkoutUrl: string }>('/subscriptions/renew', { method: 'POST' }),
  initializePayment: (planId: string) =>
    apiRequest<{ transactionId: string; merchantReference: string; checkoutUrl: string }>('/payments/initialize', {
      method: 'POST',
      body: JSON.stringify({ planId }),
    }),
  paymentHistory: () => apiRequest<PaymentTransaction[]>('/payments/history'),
  paymentStatus: (transactionId: string) =>
    apiRequest<PaymentTransaction>(`/payments/${transactionId}/status`),
};
