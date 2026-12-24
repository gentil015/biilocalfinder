import { PaymentsService } from './payments.service';

describe('PaymentsService.initialize', () => {
  const env = { ...process.env };
  afterEach(() => {
    process.env = { ...env };
  });

  function setup() {
    delete process.env.PESAPAL_CONSUMER_KEY;
    delete process.env.PESAPAL_CONSUMER_SECRET;
    process.env.WEB_URL = 'https://example.test/';
    const tx = {
      providerSubscription: { create: jest.fn().mockResolvedValue({ id: 'sub-1' }) },
      subscriptionTransaction: { create: jest.fn().mockResolvedValue({ id: 'pay-1' }) },
    };
    const prisma: any = {
      subscriptionPlan: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'plan-1', isActive: true, workspaceType: 'INDIVIDUAL', price: 4890, currency: 'RWF', name: 'STANDARD',
        }),
      },
      subscriptionTransaction: { update: jest.fn().mockResolvedValue({}) },
      $transaction: (run: any) => run(tx),
    };
    const service: any = Object.create(PaymentsService.prototype);
    const initializePayment = jest.fn().mockResolvedValue({ checkoutUrl: 'https://pay.test', gatewayReference: 'g-1', rawResponse: {} });
    Object.assign(service, {
      prisma,
      providerContext: { resolveForUser: jest.fn().mockResolvedValue({ id: 'p1', providerType: 'INDIVIDUAL' }) },
      subscriptions: { getProviderSubscription: jest.fn().mockResolvedValue({ planId: 'free' }) },
      gateway: { name: 'pesapal', initializePayment },
    });
    return { service, initializePayment };
  }

  it('sends the provider back to the web page that confirms the payment', async () => {
    const { service, initializePayment } = setup();
    await service.initialize('u1', 'plan-1');
    expect(initializePayment.mock.calls[0][0].callbackUrl).toBe('https://example.test/payment-return?payment=pay-1');
  });

  it('reports whether a real payment provider is connected', () => {
    const { service } = setup();
    expect(service.availability()).toEqual({ enabled: true });
    service.gateway = { name: 'mock' };
    expect(service.availability()).toEqual({ enabled: false });
  });
});
