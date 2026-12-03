import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { PaymentGateway, PaymentInitialization, PaymentVerification } from './payment-gateway.interface';

@Injectable()
export class MockPaymentGateway implements PaymentGateway {
  readonly name = 'mock';

  async initializePayment(input: {
    merchantReference: string;
    amount: number;
    currency: string;
  }): Promise<PaymentInitialization> {
    if (process.env.NODE_ENV === 'production') {
      throw new ServiceUnavailableException('Payment gateway credentials are not configured');
    }
    return {
      merchantReference: input.merchantReference,
      gatewayReference: `MOCK-${input.merchantReference}`,
      checkoutUrl: `${process.env.MOCK_PAYMENT_CHECKOUT_URL ?? '/payments/mock-checkout'}?ref=${encodeURIComponent(input.merchantReference)}`,
      rawResponse: { isolatedMock: true, status: 'PENDING' },
    };
  }

  async verifyPayment(_input: { merchantReference: string; gatewayReference?: string }): Promise<PaymentVerification> {
    return { status: 'PENDING', rawResponse: { isolatedMock: true } };
  }

  async processWebhook(): Promise<PaymentVerification> {
    return { status: 'PENDING', rawResponse: { isolatedMock: true } };
  }
}
