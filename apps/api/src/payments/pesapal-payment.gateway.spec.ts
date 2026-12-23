import { PesapalPaymentGateway, pesapalPaymentStatus } from './pesapal-payment.gateway';

describe('pesapalPaymentStatus', () => {
  it.each([
    // `status: "200"` is the API call succeeding, not the customer paying.
    [{ status: '200' }, 'PENDING'],
    [{ status: '200', status_code: 0, payment_status_description: 'INVALID' }, 'PENDING'],
    [{ status: '200', status_code: 2, payment_status_description: 'Failed' }, 'FAILED'],
    [{ status: '200', status_code: 3, payment_status_description: 'Reversed' }, 'FAILED'],
    [{ status: '200', status_code: 1, payment_status_description: 'Completed' }, 'SUCCEEDED'],
    [{ status: '200', status_code: 1, payment_status_description: 'Failed' }, 'FAILED'],
    [{ status: '500', status_code: 0, error: { code: 'invalid_order_tracking_id' } }, 'PENDING'],
    [{}, 'PENDING'],
  ])('%j -> %s', (raw, expected) => {
    expect(pesapalPaymentStatus(raw)).toBe(expected);
  });
});

describe('PesapalPaymentGateway.verifyPayment', () => {
  const env = process.env;
  const paid = { status: '200', status_code: 1, payment_status_description: 'Completed', amount: 5000, currency: 'RWF', merchant_reference: 'BII-1' };
  const respond = (body: unknown) =>
    jest.spyOn(global, 'fetch').mockImplementation((async (url: string) => ({
      ok: true,
      json: async () => (String(url).includes('RequestToken') ? { token: 't' } : body),
    })) as any);
  const verify = () => new PesapalPaymentGateway().verifyPayment({ merchantReference: 'BII-1', gatewayReference: 'g-1' });

  beforeEach(() => {
    process.env = { ...env, PESAPAL_CONSUMER_KEY: 'k', PESAPAL_CONSUMER_SECRET: 's', PESAPAL_BASE_URL: 'https://pesapal.test' };
  });
  afterEach(() => {
    process.env = env;
    jest.restoreAllMocks();
  });

  it('confirms a completed payment for this order', async () => {
    respond(paid);
    await expect(verify()).resolves.toMatchObject({ status: 'SUCCEEDED', amount: 5000, currency: 'RWF' });
  });

  it.each([{ merchant_reference: 'BII-OTHER' }, { amount: null }, { currency: '' }])(
    'refuses a confirmation it cannot tie to the order: %j',
    async (override) => {
      respond({ ...paid, ...override });
      await expect(verify()).rejects.toThrow('Pesapal');
    },
  );
});
