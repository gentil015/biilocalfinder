import { createHmac } from 'crypto';
import { areaOnly, jobAlertText, plainSms, readAnswer, readPrice } from './job-alert-text';
import { JobAlertsService } from './job-alerts.service';

describe('reading the words of a provider', () => {
  it.each([
    ['45000', 45000],
    ['45,000 Frw', 45000],
    ['RWF 45 000', 45000],
    ['1.200.000', 1200000],
    ['45k', 45000],
  ])('reads %s as a price', (text, price) => expect(readPrice(text)).toBe(price));

  // A wrong price goes to a client, so anything unclear is asked again.
  it.each(['1.5', '45', '45000 or 50000', 'call me 0788123456', '0788123456', '45,00', 'yes', ''])('does not guess %s', (text) =>
    expect(readPrice(text)).toBeNull(),
  );

  it('reads yes and no in our languages', () => {
    expect(['Yes', 'YEGO!', 'oui', 'Ndiyo', 'Sí'].map(readAnswer)).toEqual(Array(5).fill('yes'));
    expect(['No', 'oya', 'non.', 'hapana'].map(readAnswer)).toEqual(Array(4).fill('no'));
    expect(readAnswer('no problem, tomorrow')).toBeNull();
  });
});

describe('the SMS', () => {
  it('keeps street numbers out', () => {
    expect(areaOnly('Remera, KG 11 Ave, Kigali')).toBe('Remera, Kigali');
    expect(areaOnly('KG 11 Ave 5')).toBe('Rwanda');
  });

  it.each(['en', 'rw', 'fr', 'sw', 'es'])('fits in one message (%s)', (locale) => {
    const sms = plainSms(jobAlertText(locale).sms('Exterior and interior painting', 'Kimironko, 03/01 10:00', 'https://biilocalfinder.com/j/abcdefghijkmnp'));
    expect(sms.length).toBeLessThanOrEqual(160);
  });
});

describe('JobAlertsService', () => {
  const env = { ...process.env };
  const alert = (more = {}) => ({
    id: 'a1', token: 't1', requestId: 'r1', providerId: 'p1', userId: 'u1', phone: '+250788000001', channel: 'WHATSAPP',
    messageId: 'm1', status: 'SENT', createdAt: new Date(), answeredAt: null,
    request: {
      id: 'r1', status: 'OPEN', providerId: null, title: 'Paint', description: 'Two rooms', preferredDate: new Date('2027-01-03'), preferredTime: '10:00',
      locationNote: 'Remera, KG 11 Ave', budgetMin: null, budgetMax: null, service: { name: 'Painting' }, serviceOffering: null, _count: { images: 0 },
    },
    user: { locale: 'en' }, provider: { workspaceId: 'w1' }, ...more,
  });
  let prisma: any, notifications: any, requests: any, quotes: any, sms: any, whatsapp: any, service: JobAlertsService;

  beforeEach(() => {
    process.env = {
      ...env, WHATSAPP_JOB_TEMPLATE: 'new_job', WHATSAPP_JOB_LANGUAGES: 'en,rw', WHATSAPP_APP_SECRET: 'secret',
      WHATSAPP_VERIFY_TOKEN: 'word', WHATSAPP_PHONE_NUMBER_ID: '99',
    };
    prisma = {
      user: { findUnique: jest.fn().mockResolvedValue({ id: 'u1', phone: '+250788000001', status: 'ACTIVE', jobPhoneAlerts: true, locale: 'rw' }), update: jest.fn() },
      serviceRequest: { findUnique: jest.fn().mockResolvedValue(alert().request) },
      provider: { findFirst: jest.fn().mockResolvedValue({ id: 'p1' }) },
      quote: { findFirst: jest.fn().mockResolvedValue(null) },
      workspaceMembership: { findUnique: jest.fn().mockResolvedValue({ id: 'mm', role: 'OWNER', status: 'ACTIVE', user: { status: 'ACTIVE' } }) },
      jobAlert: {
        upsert: jest.fn().mockResolvedValue(alert({ messageId: null })), update: jest.fn(), updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUnique: jest.fn().mockResolvedValue(alert()), findFirst: jest.fn().mockResolvedValue(null), findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0),
      },
    };
    notifications = {};
    requests = { declineForProvider: jest.fn().mockResolvedValue({ ok: true }) };
    quotes = { create: jest.fn().mockResolvedValue({ id: 'q1' }) };
    sms = { isConfigured: () => true, send: jest.fn().mockResolvedValue({ providerMessageId: 'SM1' }) };
    whatsapp = { isConfigured: () => true, send: jest.fn(), sendTemplate: jest.fn().mockResolvedValue({ providerMessageId: 'wamid.1' }) };
    service = new JobAlertsService(prisma, notifications, requests, quotes, { run: jest.fn((_context, act) => act()) } as any, sms, whatsapp);
    service.onModuleInit();
  });
  afterEach(() => { process.env = env; });

  const send = (data: any = { requestId: 'r1', providerId: 'p1' }) => notifications.sendJobToPhone('u1', data);
  const from = (message: any) => service.receive({ entry: [{ changes: [{ value: { metadata: { phone_number_id: '99' }, messages: [{ from: '250788000001', ...message }] } }] }] });

  it('sends the approved text with two buttons, and no SMS', async () => {
    await expect(send()).resolves.toMatchObject({ status: 'ACCEPTED', provider: 'whatsapp-cloud' });
    expect(whatsapp.sendTemplate).toHaveBeenCalledWith({
      to: '+250788000001', name: 'new_job', language: 'rw_RW', values: ['Painting', 'Remera', '03/01 10:00'], buttons: ['accept:a1', 'decline:a1'],
    });
    expect(sms.send).not.toHaveBeenCalled();
  });

  it('uses an SMS with a link when WhatsApp fails', async () => {
    whatsapp.sendTemplate.mockRejectedValue(new Error('400'));
    await expect(send()).resolves.toMatchObject({ status: 'ACCEPTED', provider: 'twilio' });
    expect(sms.send.mock.calls[0][0].body).toContain('/j/t1');
  });

  it('stays inside the SMS limits, but always tells the provider the client chose', async () => {
    delete process.env.WHATSAPP_JOB_TEMPLATE;
    prisma.jobAlert.count.mockImplementation(({ where }: any) => Promise.resolve(where.requestId ? 5 : 10));
    await expect(send()).resolves.toMatchObject({ status: 'SKIPPED', error: 'request-sms-limit' });
    prisma.serviceRequest.findUnique.mockResolvedValue({ ...alert().request, providerId: 'p1' });
    await expect(send()).resolves.toMatchObject({ status: 'ACCEPTED' });
    prisma.jobAlert.count.mockResolvedValue(50);
    await expect(send()).resolves.toMatchObject({ status: 'SKIPPED', error: 'daily-sms-limit' });
  });

  it('sends nothing twice, to people who stopped it, or for a closed job', async () => {
    prisma.jobAlert.upsert.mockResolvedValue(alert());
    await send();
    prisma.user.findUnique.mockResolvedValue({ phone: '+250788000001', status: 'ACTIVE', jobPhoneAlerts: false, locale: 'en' });
    await expect(send()).resolves.toMatchObject({ error: 'turned-off' });
    prisma.user.findUnique.mockResolvedValue({ phone: '+250788000001', status: 'ACTIVE', jobPhoneAlerts: true, locale: 'en' });
    prisma.serviceRequest.findUnique.mockResolvedValue({ ...alert().request, status: 'BOOKED' });
    await expect(send()).resolves.toMatchObject({ error: 'request-closed' });
    expect(whatsapp.sendTemplate).not.toHaveBeenCalled();
    expect(sms.send).not.toHaveBeenCalled();
  });

  it('takes Accept, asks the price, then sends it to the client', async () => {
    prisma.jobAlert.findFirst.mockImplementation(({ where }: any) => Promise.resolve(where.id === 'a1' ? alert() : null));
    await from({ type: 'button', button: { payload: 'accept:a1' } });
    expect(whatsapp.send.mock.calls[0][0].body).toContain('45000');
    expect(quotes.create).not.toHaveBeenCalled();

    prisma.jobAlert.findFirst.mockImplementation(({ where }: any) => Promise.resolve(where.status === 'ACCEPTED' ? alert({ status: 'ACCEPTED' }) : null));
    await from({ type: 'text', text: { body: '45,000' } });
    expect(quotes.create).toHaveBeenCalledWith('u1', { requestId: 'r1', price: 45000 });
    expect(whatsapp.send.mock.calls[1][0].body).toContain('45,000');
  });

  it('takes Decline', async () => {
    prisma.jobAlert.findFirst.mockResolvedValue(alert());
    await from({ type: 'button', button: { payload: 'decline:a1' } });
    expect(requests.declineForProvider).toHaveBeenCalledWith('r1', 'u1');
  });

  it('only finds jobs that went to the number that writes', async () => {
    await from({ from: '250788999999', type: 'button', button: { payload: 'accept:a1' } });
    expect(prisma.jobAlert.findFirst.mock.calls[0][0].where).toMatchObject({ phone: '+250788999999', id: 'a1' });
    expect(quotes.create).not.toHaveBeenCalled();
  });

  it('does not guess the job when several are open', async () => {
    prisma.jobAlert.findMany.mockResolvedValue([alert(), alert({ id: 'a2' })]);
    await from({ type: 'text', text: { body: '45000' } });
    expect(quotes.create).not.toHaveBeenCalled();
  });

  it('answers a job one time only', async () => {
    prisma.jobAlert.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.answer('t1', 45000)).rejects.toThrow('already answered');
    expect(quotes.create).not.toHaveBeenCalled();
  });

  it('gives the job back when the price could not be sent', async () => {
    quotes.create.mockRejectedValue(new Error('restricted'));
    await expect(service.answer('t1', 45000)).rejects.toThrow('restricted');
    expect(prisma.jobAlert.update).toHaveBeenCalledWith({ where: { id: 'a1' }, data: { status: 'SENT', answeredAt: null } });
  });

  it('refuses a late or closed job, a silly price and a person who left the company', async () => {
    await expect(service.answer('t1', 5)).rejects.toThrow('Write a price');
    prisma.workspaceMembership.findUnique.mockResolvedValue({ status: 'SUSPENDED', user: { status: 'ACTIVE' } });
    await expect(service.answer('t1', 45000)).rejects.toThrow('cannot answer');
    prisma.jobAlert.findUnique.mockResolvedValue(alert({ createdAt: new Date(Date.now() - 8 * 86_400_000) }));
    await expect(service.answer('t1', 45000)).rejects.toThrow('no longer open');
    expect(quotes.create).not.toHaveBeenCalled();
  });

  it('sends an SMS when Meta could not deliver', async () => {
    await service.receive({ entry: [{ changes: [{ value: { metadata: { phone_number_id: '99' }, statuses: [{ id: 'm1', status: 'failed' }] } }] }] });
    expect(sms.send).toHaveBeenCalledTimes(1);
  });

  it('stops and starts again on request', async () => {
    await from({ type: 'text', text: { body: 'STOP' } });
    expect(prisma.user.update).toHaveBeenCalledWith({ where: { id: 'u1' }, data: { jobPhoneAlerts: false } });
  });

  it('trusts only messages signed by Meta', () => {
    const body = Buffer.from('{"a":1}');
    const signature = `sha256=${createHmac('sha256', 'secret').update(body).digest('hex')}`;
    expect(service.signedByMeta(body, signature)).toBe(true);
    expect(service.signedByMeta(Buffer.from('{"a":2}'), signature)).toBe(false);
    expect(service.signedByMeta(body, undefined)).toBe(false);
    delete process.env.WHATSAPP_APP_SECRET;
    expect(service.signedByMeta(body, `sha256=${createHmac('sha256', '').update(body).digest('hex')}`)).toBe(false);
  });
});
