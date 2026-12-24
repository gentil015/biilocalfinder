import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { ProviderContextService } from '../providers/provider-context.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PaymentGateway } from './payment-gateway.interface';
import { MockPaymentGateway } from './mock-payment.gateway';
import { PesapalPaymentGateway } from './pesapal-payment.gateway';

@Injectable()
export class PaymentsService {
  private readonly gateway: PaymentGateway;

  constructor(
    private prisma: PrismaService,
    private providerContext: ProviderContextService,
    private subscriptions: SubscriptionsService,
    private notifications: NotificationsService,
  ) {
    this.gateway =
      process.env.PESAPAL_CONSUMER_KEY && process.env.PESAPAL_CONSUMER_SECRET
        ? new PesapalPaymentGateway()
        : new MockPaymentGateway();
  }

  /** Whether a real payment provider is connected, so screens can say so up front. */
  availability() {
    return { enabled: this.gateway.name !== 'mock' };
  }

  async initialize(userId: string, planId: string) {
    const provider = await this.providerContext.resolveForUser(userId);
    const plan = await this.prisma.subscriptionPlan.findUnique({
      where: { id: planId },
      include: { entitlements: true },
    });
    if (!plan || !plan.isActive) throw new BadRequestException('This plan is not available');
    if (plan.workspaceType !== provider.providerType) throw new BadRequestException('This plan does not match your workspace type');
    if (plan.price.toString() === '0') throw new BadRequestException('The Free plan does not require payment');

    const current = await this.subscriptions.getProviderSubscription(provider.id);
    const merchantReference = `BII-SUB-${randomUUID()}`;
    const result = await this.prisma.$transaction(async (tx) => {
      const pending = await tx.providerSubscription.create({
        data: {
          providerId: provider.id,
          planId: plan.id,
          status: 'PENDING',
          startDate: new Date(),
          endDate: null,
          autoRenew: false,
        },
      });
      const transaction = await tx.subscriptionTransaction.create({
        data: {
          subscriptionId: pending.id,
          providerId: provider.id,
          planId: plan.id,
          amount: plan.price,
          currency: plan.currency,
          paymentProvider: this.gateway.name,
          merchantReference,
          paymentStatus: 'PENDING',
        },
      });
      return { pending, transaction };
    });

    let initialized;
    try {
      initialized = await this.gateway.initializePayment({
        merchantReference,
        amount: Number(plan.price),
        currency: plan.currency,
        description: `BII LocalFinder ${plan.name} subscription`,
        // The provider's browser comes back to the web app, which then asks us
        // to verify the payment. Being sent back is never proof of payment.
        callbackUrl: `${(process.env.WEB_URL ?? '').replace(/\/$/, '')}/payment-return?payment=${encodeURIComponent(result.transaction.id)}`,
      });
    } catch (error) {
      await this.prisma.subscriptionTransaction.update({
        where: { id: result.transaction.id },
        data: {
          paymentStatus: 'FAILED',
          failureReason: error instanceof Error ? error.message : 'Payment initialization failed',
        },
      });
      throw error;
    }

    await this.prisma.subscriptionTransaction.update({
      where: { id: result.transaction.id },
      data: {
        transactionReference: initialized.gatewayReference,
        gatewayResponse: initialized.rawResponse as object,
      },
    });

    return {
      transactionId: result.transaction.id,
      merchantReference,
      gatewayReference: initialized.gatewayReference,
      checkoutUrl: initialized.checkoutUrl,
      plan,
      currentPlanId: current.planId,
    };
  }

  async renew(userId: string) {
    const provider = await this.providerContext.resolveForUser(userId);
    const subscription = await this.subscriptions.getProviderSubscription(provider.id);
    return this.initialize(userId, subscription.planId);
  }

  async status(userId: string, transactionId: string) {
    const provider = await this.providerContext.resolveForUser(userId);
    const transaction = await this.prisma.subscriptionTransaction.findUnique({
      where: { id: transactionId },
      include: { subscription: true, plan: true },
    });
    if (!transaction || transaction.providerId !== provider.id) throw new NotFoundException('Payment not found');
    return this.verifyAndActivate(transaction.id);
  }

  async history(userId: string) {
    const provider = await this.providerContext.resolveForUser(userId);
    return this.prisma.subscriptionTransaction.findMany({
      where: { providerId: provider.id },
      include: { plan: true, subscription: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * The webhook is unauthenticated, so its body is only a hint about *which*
   * order to look at. Payment state always comes from asking the gateway about
   * the reference we stored ourselves, nothing from the body is persisted, and
   * the reply carries no transaction or subscription details.
   */
  async webhook(payload: unknown) {
    const body = (payload && typeof payload === 'object' ? payload : {}) as Record<string, unknown>;
    const merchantReference = [
      body.OrderMerchantReference,
      body.merchantReference,
      body.MerchantReference,
      body.merchant_reference,
    ].find((value): value is string => typeof value === 'string' && value.length > 0 && value.length <= 100);
    if (!merchantReference) throw new BadRequestException('Merchant reference is required');
    const transaction = await this.prisma.subscriptionTransaction.findUnique({
      where: { merchantReference },
      select: { id: true },
    });
    if (!transaction) throw new NotFoundException('Payment transaction not found');
    await this.verifyAndActivate(transaction.id);
    return {
      orderNotificationType: body.OrderNotificationType ?? null,
      orderTrackingId: body.OrderTrackingId ?? null,
      orderMerchantReference: merchantReference,
      status: 200,
    };
  }

  async listAdmin(providerId?: string) {
    return this.prisma.subscriptionTransaction.findMany({
      where: providerId ? { providerId } : undefined,
      include: { provider: { select: { id: true, businessName: true } }, plan: true, subscription: true },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  private async verifyAndActivate(transactionId: string) {
    const transaction = await this.prisma.subscriptionTransaction.findUnique({
      where: { id: transactionId },
      include: { subscription: true, plan: true },
    });
    if (!transaction) throw new NotFoundException('Payment not found');
    if (transaction.paymentStatus === 'SUCCEEDED') return transaction;

    const verification = await this.gateway.verifyPayment({
      merchantReference: transaction.merchantReference ?? '',
      gatewayReference: transaction.transactionReference ?? undefined,
    });

    if (verification.status === 'FAILED') {
      await this.prisma.subscriptionTransaction.update({
        where: { id: transaction.id },
        data: {
          paymentStatus: 'FAILED',
          failureReason: verification.failureReason ?? 'Payment failed',
          gatewayResponse: verification.rawResponse as object,
        },
      });
      await this.prisma.providerSubscription.update({
        where: { id: transaction.subscriptionId },
        data: { status: 'CANCELLED', cancelledAt: new Date() },
      });
      return this.prisma.subscriptionTransaction.findUnique({ where: { id: transaction.id }, include: { plan: true } });
    }

    if (verification.status !== 'SUCCEEDED') {
      await this.prisma.subscriptionTransaction.update({
        where: { id: transaction.id },
        data: { gatewayResponse: verification.rawResponse as object },
      });
      return transaction;
    }

    if (verification.amount != null && verification.amount !== Number(transaction.amount)) {
      throw new BadRequestException('Verified payment amount does not match the subscription order');
    }
    if (verification.currency && verification.currency.toUpperCase() !== transaction.currency.toUpperCase()) {
      throw new BadRequestException('Verified payment currency does not match the subscription order');
    }
    if (!transaction.merchantReference) throw new ServiceUnavailableException('Merchant reference is missing');

    return this.prisma.$transaction(async (tx) => {
      const claimed = await tx.subscriptionTransaction.updateMany({
        where: { id: transaction.id, paymentStatus: { not: 'SUCCEEDED' } },
        data: {
          paymentStatus: 'SUCCEEDED',
          paidAt: new Date(),
          gatewayResponse: verification.rawResponse as object,
          transactionReference: verification.gatewayReference ?? transaction.transactionReference,
        },
      });
      if (claimed.count !== 1) {
        return tx.subscriptionTransaction.findUnique({ where: { id: transaction.id }, include: { plan: true } });
      }

      const current = await tx.providerSubscription.findFirst({
        where: { providerId: transaction.providerId, status: 'ACTIVE' },
      });
      const now = new Date();
      const baseEnd = current?.endDate && current.endDate > now ? current.endDate : now;
      const endDate = new Date(baseEnd);
      endDate.setUTCMonth(endDate.getUTCMonth() + 1);

      await tx.providerSubscription.updateMany({
        where: { providerId: transaction.providerId, status: 'ACTIVE', id: { not: transaction.subscriptionId } },
        data: { status: 'CANCELLED', cancelledAt: now },
      });
      await tx.providerSubscription.update({
        where: { id: transaction.subscriptionId },
        data: {
          status: 'ACTIVE',
          startDate: now,
          endDate,
          renewalDate: endDate,
          // Reset reminder markers for the new billing cycle.
          reminder7dSentAt: null,
          reminder3dSentAt: null,
          reminder1dSentAt: null,
          expiredNoticeSentAt: null,
          followUpSentAt: null,
        },
      });
      await tx.provider.update({
        where: { id: transaction.providerId },
        data: { subscriptionStatus: 'ACTIVE' },
      });
      await tx.subscriptionHistory.create({
        data: {
          providerId: transaction.providerId,
          subscriptionId: transaction.subscriptionId,
          previousPlanId: current?.planId,
          newPlanId: transaction.planId,
          action: current?.planId === transaction.planId ? 'RENEWAL' : 'UPGRADE',
          reason: 'Payment verified and subscription activated',
          effectiveAt: now,
        },
      });
      const updated = await tx.subscriptionTransaction.findUnique({ where: { id: transaction.id }, include: { plan: true, subscription: true } });
      const provider = await tx.provider.findUnique({ where: { id: transaction.providerId }, select: { userId: true } });
      if (provider && updated) {
        const action = current?.planId === transaction.planId ? 'RENEWAL' : 'UPGRADE';
        await this.notifications.notify({
          userId: provider.userId,
          type: action === 'RENEWAL' ? 'SUBSCRIPTION_RENEWED' : 'SUBSCRIPTION_STARTED',
          title: action === 'RENEWAL' ? 'Subscription renewed' : 'Subscription activated',
          body: action === 'RENEWAL'
            ? `Your ${updated.plan.name} plan has been renewed successfully.`
            : `Your ${updated.plan.name} plan is now active.`,
          data: { subscriptionId: transaction.subscriptionId, planId: transaction.planId, planName: updated.plan.name, endDate: endDate.toISOString() },
          eventKey: `subscription:${transaction.subscriptionId}:${action.toLowerCase()}:${updated.id}`,
          dedupeKey: `subscription:${transaction.subscriptionId}:${action.toLowerCase()}:${updated.id}`,
        });
      }
      return updated;
    });
  }
}
