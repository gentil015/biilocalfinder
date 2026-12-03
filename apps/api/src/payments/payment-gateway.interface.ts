export interface PaymentInitialization {
  checkoutUrl: string;
  gatewayReference: string;
  merchantReference: string;
  rawResponse?: Record<string, unknown>;
}

export interface PaymentVerification {
  status: 'PENDING' | 'SUCCEEDED' | 'FAILED';
  gatewayReference?: string;
  amount?: number;
  currency?: string;
  rawResponse?: Record<string, unknown>;
  failureReason?: string;
}

export interface PaymentGateway {
  readonly name: string;
  initializePayment(input: {
    merchantReference: string;
    amount: number;
    currency: string;
    description: string;
    callbackUrl: string;
  }): Promise<PaymentInitialization>;
  verifyPayment(input: { merchantReference: string; gatewayReference?: string }): Promise<PaymentVerification>;
  processWebhook(payload: unknown, headers: Record<string, string>): Promise<PaymentVerification>;
}
