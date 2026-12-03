import { MockPaymentGateway } from './mock-payment.gateway';

describe('MockPaymentGateway', () => {
  it('never verifies a mock payment as successful', async () => {
    const gateway = new MockPaymentGateway();
    await expect(gateway.verifyPayment({ merchantReference: 'BII-SUB-test' })).resolves.toMatchObject({
      status: 'PENDING',
    });
  });
});
