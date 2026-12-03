import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { PaymentGateway, PaymentInitialization, PaymentVerification } from './payment-gateway.interface';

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
    const statusText = String(raw.status ?? raw.payment_status ?? raw.status_code ?? '').toUpperCase();
    const status: PaymentVerification['status'] =
      statusText === 'COMPLETED' || statusText === '200' || statusText === 'SUCCESSFUL'
        ? 'SUCCEEDED'
        : statusText === 'FAILED' || statusText === 'INVALID'
          ? 'FAILED'
          : 'PENDING';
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
