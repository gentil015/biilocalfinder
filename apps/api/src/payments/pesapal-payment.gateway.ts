import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { PaymentGateway, PaymentInitialization, PaymentVerification } from './payment-gateway.interface';

/**
 * Maps a GetTransactionStatus body to our payment state.
 *
 * Only `status_code` / `payment_status_description` describe the payment. The
 * top-level `status` is the outcome of the API *call* — it is "200" even for a
 * declined card — so it must never be read as proof of payment.
 */
export function pesapalPaymentStatus(raw: Record<string, unknown>): PaymentVerification['status'] {
  const code = raw.status_code == null ? null : Number(raw.status_code);
  const description = String(raw.payment_status_description ?? '').trim().toUpperCase();
  if (code === 1 && (description === '' || description === 'COMPLETED')) return 'SUCCEEDED';
  if (code === null && description === 'COMPLETED') return 'SUCCEEDED';
  // 2 = failed, 3 = reversed. 0 ("invalid") also covers "customer has not paid
  // yet", so it stays pending and is checked again later.
  if (code === 2 || code === 3 || description === 'FAILED' || description === 'REVERSED') return 'FAILED';
  return 'PENDING';
}

@Injectable()
export class PesapalPaymentGateway implements PaymentGateway {
  readonly name = 'pesapal';

  private baseUrl() {
    return (process.env.PESAPAL_BASE_URL ?? '').replace(/\/$/, '');
  }

  private async token() {
    if (!process.env.PESAPAL_CONSUMER_KEY || !process.env.PESAPAL_CONSUMER_SECRET) {
      throw new ServiceUnavailableException('Pesapal credentials are not configured');
    }
    const response = await fetch(`${this.baseUrl()}/api/Auth/RequestToken`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        consumer_key: process.env.PESAPAL_CONSUMER_KEY,
        consumer_secret: process.env.PESAPAL_CONSUMER_SECRET,
      }),
    });
    if (!response.ok) throw new ServiceUnavailableException('Pesapal authentication failed');
    const body = await response.json() as { token?: string };
    if (!body.token) throw new ServiceUnavailableException('Pesapal did not return an access token');
    return body.token;
  }

  async initializePayment(input: {
    merchantReference: string;
    amount: number;
    currency: string;
    description: string;
    callbackUrl: string;
  }): Promise<PaymentInitialization> {
    const token = await this.token();
    const response = await fetch(`${this.baseUrl()}/api/Transactions/SubmitOrderRequest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        id: input.merchantReference,
        currency: input.currency,
        amount: input.amount,
        description: input.description,
        callback_url: input.callbackUrl,
        notification_id: process.env.PESAPAL_IPN_ID,
      }),
    });
    const raw = await response.json().catch(() => ({})) as Record<string, unknown>;
    if (!response.ok) throw new ServiceUnavailableException('Pesapal could not create the payment order');
    const redirectUrl = raw.redirect_url as string | undefined;
    const orderTrackingId = raw.order_tracking_id as string | undefined;
    if (!redirectUrl || !orderTrackingId) throw new ServiceUnavailableException('Pesapal returned an incomplete order');
    return {
      checkoutUrl: redirectUrl,
      gatewayReference: orderTrackingId,
      merchantReference: input.merchantReference,
      rawResponse: raw,
    };
  }

  async verifyPayment(input: { merchantReference: string; gatewayReference?: string }): Promise<PaymentVerification> {
    const token = await this.token();
    if (!input.gatewayReference) throw new ServiceUnavailableException('Pesapal transaction reference is missing');
    const response = await fetch(
      `${this.baseUrl()}/api/Transactions/GetTransactionStatus?orderTrackingId=${encodeURIComponent(input.gatewayReference)}`,
      { headers: { Accept: 'application/json', Authorization: `Bearer ${token}` } },
    );
    const raw = await response.json().catch(() => ({})) as Record<string, unknown>;
    if (!response.ok) throw new ServiceUnavailableException('Pesapal status verification failed');
    const status = pesapalPaymentStatus(raw);
    // A paid order must be provably *this* order. Missing details fail closed
    // rather than skipping the caller's amount/currency comparison.
    if (status === 'SUCCEEDED') {
      const paid = Number(raw.amount);
      if (raw.amount == null || !Number.isFinite(paid) || typeof raw.currency !== 'string' || !raw.currency) {
        throw new ServiceUnavailableException('Pesapal returned an incomplete payment confirmation');
      }
      if (raw.merchant_reference !== input.merchantReference) {
        throw new ServiceUnavailableException('Pesapal payment does not belong to this order');
      }
    }
    const amount = typeof raw.amount === 'number' ? raw.amount : Number(raw.amount);
    return {
      status,
      gatewayReference: input.gatewayReference,
      amount: Number.isFinite(amount) ? amount : undefined,
      currency: typeof raw.currency === 'string' ? raw.currency : undefined,
      rawResponse: raw,
      failureReason: status === 'FAILED' ? String(raw.payment_status_description ?? 'Payment failed') : undefined,
    };
  }

  async processWebhook(payload: unknown): Promise<PaymentVerification> {
    const body = payload as { OrderTrackingId?: string; orderTrackingId?: string; merchantReference?: string; MerchantReference?: string };
    const gatewayReference = body.OrderTrackingId ?? body.orderTrackingId;
    const merchantReference = body.merchantReference ?? body.MerchantReference;
    if (!gatewayReference || !merchantReference) throw new ServiceUnavailableException('Invalid Pesapal webhook');
    return this.verifyPayment({ merchantReference, gatewayReference });
  }
}
