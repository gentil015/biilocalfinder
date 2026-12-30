import { BadRequestException, Inject, Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { JobAlert, JobAlertStatus } from '@prisma/client';
import { createHmac, randomInt, timingSafeEqual } from 'crypto';
import { emailWebBaseUrl } from '../common/utils/email-web-url';
import { isNow } from '../common/kigali-day';
import { isE164 } from '../common/phone';
import { WorkspaceContextService } from '../common/workspace/workspace-context.service';
import { SMS_SENDER, SmsSender } from '../notifications/channels/sms-sender';
import { WHATSAPP_SENDER, WhatsAppSender } from '../notifications/channels/whatsapp-sender';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { QuotesService } from '../quotes/quotes.service';
import { ServiceRequestsService } from '../service-requests/service-requests.service';
import { areaOnly, isJobPrice, jobAlertText, plainSms, readAnswer, readPrice } from './job-alert-text';

const DAY = 24 * 60 * 60_000;
/** After this the link and the buttons stop working. */
const ANSWER_WITHIN = 7 * DAY;
const OPEN_REQUEST = ['OPEN', 'QUOTED', 'NEGOTIATING'];
const LETTERS = 'abcdefghijkmnpqrstuvwxyz23456789';
/** Meta's name for the language of an approved text. */
const META_LANGUAGE: Record<string, string> = { rw: 'rw_RW' };

const limit = (name: string, fallback: number) => {
  const value = Number(process.env[name]);
  return process.env[name] && Number.isInteger(value) && value >= 0 ? value : fallback;
};

const REQUEST = {
  select: {
    id: true,
    status: true,
    providerId: true,
    title: true,
    description: true,
    preferredDate: true,
    preferredTime: true,
    urgent: true,
    createdAt: true,
    locationNote: true,
    budgetMin: true,
    budgetMax: true,
    service: { select: { name: true } },
    serviceOffering: { select: { currency: true } },
    _count: { select: { images: true } },
  },
} as const;
const FULL = { request: REQUEST, user: { select: { locale: true } }, provider: { select: { workspaceId: true } } } as const;

/** Sends new jobs to the provider's phone and takes the answer from there. */
@Injectable()
export class JobAlertsService implements OnModuleInit {
  private readonly logger = new Logger(JobAlertsService.name);

  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
    private requests: ServiceRequestsService,
    private quotes: QuotesService,
    private workspaces: WorkspaceContextService,
    @Inject(SMS_SENDER) private sms: SmsSender,
    @Inject(WHATSAPP_SENDER) private whatsapp: WhatsAppSender,
  ) {}

  onModuleInit() {
    if (!this.whatsappReady() && !this.sms.isConfigured()) return;
    this.notifications.sendJobToPhone = (userId, data) => this.send(userId, data);
  }

  /** Buttons are only useful when Meta approved our text and can bring us the answer. */
  private whatsappReady() {
    return (
      this.whatsapp.isConfigured() &&
      Boolean(process.env.WHATSAPP_JOB_TEMPLATE && process.env.WHATSAPP_APP_SECRET && process.env.WHATSAPP_VERIFY_TOKEN)
    );
  }

  async send(userId: string, data: Record<string, unknown> | undefined) {
    const skipped = (error: string) => ({ status: 'SKIPPED', error });
    if (typeof data?.requestId !== 'string') return skipped('no-request');

    const [user, request] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId }, select: { phone: true, status: true, jobPhoneAlerts: true, locale: true } }),
      this.prisma.serviceRequest.findUnique({ where: { id: data.requestId }, ...REQUEST }),
    ]);
    if (!user?.jobPhoneAlerts || user.status !== 'ACTIVE') return skipped('turned-off');
    if (!isE164(user.phone)) return skipped('no-phone');
    // The message may have waited for the morning.
    if (!request || !OPEN_REQUEST.includes(request.status)) return skipped('request-closed');

    const providerId = typeof data.providerId === 'string' ? data.providerId : request.providerId;
    const provider = providerId ? await this.prisma.provider.findFirst({ where: { id: providerId, userId }, select: { id: true } }) : null;
    if (!provider) return skipped('no-provider');
    const phone = user.phone!.trim();

    const alert = await this.prisma.jobAlert.upsert({
      where: { requestId_userId: { requestId: request.id, userId } },
      create: { token: newToken(), requestId: request.id, providerId: provider.id, userId, phone, channel: 'WHATSAPP' },
      update: {},
    });
    // Already sent; this is a second try after a later step failed.
    if (alert.messageId) return { status: 'ACCEPTED', providerMessageId: alert.messageId };
    if (alert.status !== 'SENT') return skipped('answered');

    if (this.whatsappReady()) {
      try {
        const messageId = await this.sendWhatsApp(alert, user.locale, request);
        return { status: 'ACCEPTED', provider: 'whatsapp-cloud', providerMessageId: messageId };
      } catch (error) {
        this.logger.warn(`WhatsApp job message failed, trying SMS: ${(error as Error).message}`);
        if (!this.sms.isConfigured()) throw error;
      }
    }
    return this.sendSms(alert, user.locale, request);
  }

  private async sendWhatsApp(alert: JobAlert, locale: string, request: JobRequest) {
    const approved = (process.env.WHATSAPP_JOB_LANGUAGES || 'en').split(',').map((item) => item.trim());
    const language = approved.includes(locale) ? locale : approved[0];
    const { providerMessageId } = await this.whatsapp.sendTemplate({
      to: alert.phone,
      name: process.env.WHATSAPP_JOB_TEMPLATE!,
      language: META_LANGUAGE[language] ?? language,
      values: [request.service.name, areaOnly(request.locationNote), isNow(request) ? jobAlertText(language).now : (readableDay(request) ?? jobAlertText(language).soon)],
      buttons: [`accept:${alert.id}`, `decline:${alert.id}`],
    });
    await this.prisma.jobAlert.update({ where: { id: alert.id }, data: { channel: 'WHATSAPP', messageId: providerMessageId ?? alert.id } });
    return providerMessageId;
  }

  /** An SMS costs about $0.20 in Rwanda, so there are limits. */
  private async sendSms(alert: JobAlert, locale: string, request: JobRequest) {
    if (!this.sms.isConfigured()) return { status: 'SKIPPED', error: 'sms-not-configured' };
    const sent = { channel: 'SMS', messageId: { not: null } };
    const [today, forJob] = await Promise.all([
      this.prisma.jobAlert.count({ where: { ...sent, createdAt: { gte: new Date(Date.now() - DAY) } } }),
      this.prisma.jobAlert.count({ where: { ...sent, requestId: request.id } }),
    ]);
    if (today >= limit('JOB_SMS_PER_DAY', 50)) {
      this.logger.warn('The daily limit of job SMS is reached (JOB_SMS_PER_DAY)');
      return { status: 'SKIPPED', error: 'daily-sms-limit' };
    }
    // The provider the client chose always gets it.
    if (request.providerId !== alert.providerId && forJob >= limit('JOB_SMS_PER_REQUEST', 5)) {
      return { status: 'SKIPPED', error: 'request-sms-limit' };
    }
    const where = [areaOnly(request.locationNote).slice(0, 25), isNow(request) ? jobAlertText(locale).now : readableDay(request)].filter(Boolean).join(', ');
    const body = plainSms(jobAlertText(locale).sms(request.service.name.slice(0, 30), where, this.link(alert)));
    const { providerMessageId } = await this.sms.send({ to: alert.phone, body });
    await this.prisma.jobAlert.update({ where: { id: alert.id }, data: { channel: 'SMS', messageId: providerMessageId ?? alert.id } });
    return { status: 'ACCEPTED', provider: 'twilio', providerMessageId };
  }

  private link(alert: Pick<JobAlert, 'token'>) {
    return `${emailWebBaseUrl()}/j/${alert.token}`;
  }

  // ---------- The page of the link ----------

  async open(token: string) {
    const alert = await this.byToken(token);
    const { request } = alert;
    return {
      state: this.stateOf(alert),
      service: request.service.name,
      title: request.title,
      description: request.description,
      area: areaOnly(request.locationNote),
      day: request.preferredDate,
      time: request.preferredTime,
      budgetMin: request.budgetMin == null ? null : Number(request.budgetMin),
      budgetMax: request.budgetMax == null ? null : Number(request.budgetMax),
      currency: request.serviceOffering?.currency ?? 'RWF',
      photos: request._count.images,
      requestId: request.id,
    };
  }

  async answer(token: string, price: number | null) {
    const alert = await this.byToken(token);
    if (this.stateOf(alert) === 'CLOSED') throw new BadRequestException('This job is no longer open.');
    if (price === null) await this.decline(alert);
    else await this.accept(alert, price);
    return this.open(token);
  }

  async stop(token: string) {
    const alert = await this.byToken(token);
    await this.prisma.user.update({ where: { id: alert.userId }, data: { jobPhoneAlerts: false } });
    return { ok: true };
  }

  private async byToken(token: string) {
    const alert = await this.prisma.jobAlert.findUnique({ where: { token }, include: FULL });
    if (!alert) throw new NotFoundException('This link does not work');
    return alert;
  }

  private stateOf(alert: OpenAlert): 'OPEN' | 'PRICED' | 'DECLINED' | 'CLOSED' {
    if (alert.status === 'PRICED' || alert.status === 'DECLINED') return alert.status;
    const late = Date.now() - alert.createdAt.getTime() > ANSWER_WITHIN;
    return late || !OPEN_REQUEST.includes(alert.request.status) ? 'CLOSED' : 'OPEN';
  }

  // ---------- The answer itself ----------

  private async accept(alert: OpenAlert, price: number) {
    if (!isJobPrice(price)) throw new BadRequestException('Write a price in RWF, for example 45000.');
    // The provider may have sent a price in the app already.
    const earlier = await this.prisma.quote.findFirst({ where: { requestId: alert.requestId, providerId: alert.providerId }, select: { id: true } });
    await this.settle(alert, 'PRICED', async () => {
      if (!earlier) await this.quotes.create(alert.userId, { requestId: alert.requestId, price });
    });
    if (earlier) throw new BadRequestException('You already sent a price for this job.');
  }

  private decline(alert: OpenAlert) {
    return this.settle(alert, 'DECLINED', () => this.requests.declineForProvider(alert.requestId, alert.userId));
  }

  /** One answer per job: a second press, or a repeated message from Meta, changes nothing. */
  private async settle(alert: OpenAlert, status: JobAlertStatus, act: () => Promise<unknown>) {
    const claimed = await this.prisma.jobAlert.updateMany({
      where: { id: alert.id, status: { in: ['SENT', 'ACCEPTED'] } },
      data: { status, answeredAt: new Date() },
    });
    if (!claimed.count) throw new BadRequestException('You already answered this job.');
    try {
      await this.asProvider(alert, act);
    } catch (error) {
      await this.prisma.jobAlert.update({ where: { id: alert.id }, data: { status: alert.status, answeredAt: alert.answeredAt } });
      throw error;
    }
  }

  /** The same rights as when this person is logged in to this company, and no more. */
  private async asProvider<T>(alert: OpenAlert, act: () => Promise<T>): Promise<T> {
    const { workspaceId } = alert.provider;
    const member = await this.prisma.workspaceMembership.findUnique({
      where: { workspaceId_userId: { workspaceId, userId: alert.userId } },
      select: { id: true, role: true, status: true, user: { select: { status: true } } },
    });
    if (member?.status !== 'ACTIVE' || member.user.status !== 'ACTIVE') throw new BadRequestException('This account cannot answer now.');
    return this.workspaces.run(
      { userId: alert.userId, workspaceId, membershipId: member.id, role: member.role, providerId: alert.providerId },
      act,
    );
  }

  // ---------- Messages from WhatsApp ----------

  verifyToken(token: unknown) {
    const expected = process.env.WHATSAPP_VERIFY_TOKEN;
    return Boolean(expected) && typeof token === 'string' && same(token, expected!);
  }

  /** Only Meta knows our app secret, so nobody else can answer for a provider. */
  signedByMeta(body: Buffer | undefined, signature: unknown) {
    const secret = process.env.WHATSAPP_APP_SECRET;
    if (!secret || !body || typeof signature !== 'string') return false;
    return same(signature, `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`);
  }

  async receive(payload: any) {
    for (const change of (payload?.entry ?? []).flatMap((entry: any) => entry?.changes ?? [])) {
      const { messages = [], statuses = [], metadata } = change?.value ?? {};
      if (metadata?.phone_number_id !== process.env.WHATSAPP_PHONE_NUMBER_ID) continue;
      for (const status of statuses) if (status?.status === 'failed') await this.safely(() => this.notDelivered(String(status.id)));
      for (const message of messages) await this.safely(() => this.read(message));
    }
  }

  private async safely(act: () => Promise<unknown>) {
    try {
      await act();
    } catch (error) {
      this.logger.error(`WhatsApp message was not handled: ${(error as Error).message}`);
    }
  }

  /** For example a number without WhatsApp. */
  private async notDelivered(messageId: string) {
    const alert = await this.prisma.jobAlert.findUnique({ where: { messageId }, include: FULL });
    if (alert?.channel !== 'WHATSAPP' || alert.status !== 'SENT' || this.stateOf(alert) !== 'OPEN') return;
    // Meta can report the same message twice.
    const claimed = await this.prisma.jobAlert.updateMany({ where: { id: alert.id, channel: 'WHATSAPP' }, data: { channel: 'SMS', messageId: null } });
    if (claimed.count) await this.sendSms(alert, alert.user.locale, alert.request);
  }

  private async read(message: any) {
    if (typeof message?.from !== 'string') return;
    const phone = `+${message.from.replace(/\D/g, '')}`;
    const text: string = message.type === 'text' ? String(message.text?.body ?? '') : '';
    const person = await this.prisma.user.findUnique({ where: { phone }, select: { id: true, locale: true } });
    const texts = jobAlertText(person?.locale);
    const reply = (body: string) => this.whatsapp.send({ to: phone, body });

    if (/^\s*(stop|start)\W*$/i.test(text) && person) {
      const on = /start/i.test(text);
      await this.prisma.user.update({ where: { id: person.id }, data: { jobPhoneAlerts: on } });
      return reply(on ? texts.started : texts.stopped);
    }

    const [pressed, id] = String(message.button?.payload ?? '').split(':');
    const answer = pressed === 'accept' ? 'yes' : pressed === 'decline' ? 'no' : readAnswer(text);
    const price = readPrice(text);
    if (!answer && price === null) {
      const waiting = await this.find(phone, { status: 'ACCEPTED' });
      return reply(waiting ? texts.noPrice : texts.help);
    }

    // The button names the job. Typed words belong to the message they answer, or else
    // to the job that waits for a price, or else to the only job without an answer.
    const alert =
      (id ? await this.find(phone, { id }) : null) ??
      (!id && message.context?.id ? await this.find(phone, { messageId: String(message.context.id) }) : null) ??
      (!id ? await this.find(phone, { status: 'ACCEPTED' }) : null) ??
      (!id ? await this.onlyOpen(phone) : null);
    if (!alert) return reply(id ? texts.closed : texts.help);

    const service = alert.request.service.name;
    if (this.stateOf(alert) !== 'OPEN') return reply(texts.closed);
    try {
      if (answer === 'no') {
        await this.decline(alert);
        return await reply(texts.declined);
      }
      if (price === null) {
        await this.prisma.jobAlert.updateMany({ where: { id: alert.id, status: { in: ['SENT', 'ACCEPTED'] } }, data: { status: 'ACCEPTED', answeredAt: new Date() } });
        return await reply(texts.askPrice(service));
      }
      await this.accept(alert, price);
      return await reply(texts.sent(`RWF ${price.toLocaleString('en-US')}`, service));
    } catch (error) {
      this.logger.warn(`WhatsApp answer for job ${alert.requestId} failed: ${(error as Error).message}`);
      return reply(`${texts.failed} ${this.link(alert)}`);
    }
  }

  /** Always with the phone: nobody can answer a job that went to another number. */
  /** @internal */
  find(phone: string, where: { id?: string; messageId?: string; status?: JobAlertStatus }) {
    return this.prisma.jobAlert.findFirst({
      where: { phone, createdAt: { gte: new Date(Date.now() - ANSWER_WITHIN) }, ...where },
      orderBy: { answeredAt: { sort: 'desc', nulls: 'last' } },
      include: FULL,
    });
  }

  private async onlyOpen(phone: string) {
    const open = await this.prisma.jobAlert.findMany({
      where: { phone, status: 'SENT', createdAt: { gte: new Date(Date.now() - ANSWER_WITHIN) }, request: { status: { in: ['OPEN', 'QUOTED', 'NEGOTIATING'] } } },
      take: 2,
      include: FULL,
    });
    return open.length === 1 ? open[0] : null;
  }
}

type OpenAlert = NonNullable<Awaited<ReturnType<JobAlertsService['find']>>>;
type JobRequest = OpenAlert['request'];

const newToken = () => Array.from({ length: 14 }, () => LETTERS[randomInt(LETTERS.length)]).join('');

function same(left: string, right: string) {
  const [a, b] = [Buffer.from(left), Buffer.from(right)];
  return a.length === b.length && timingSafeEqual(a, b);
}

/** "03/01 10:00": short and the same in every language. */
function readableDay(request: { preferredDate: Date | null; preferredTime: string | null }) {
  if (!request.preferredDate) return undefined;
  const [, month, day] = request.preferredDate.toISOString().slice(0, 10).split('-');
  return [`${day}/${month}`, request.preferredTime?.slice(0, 12)].filter(Boolean).join(' ');
}
