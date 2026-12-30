import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogService } from '../common/services/audit-log.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ProvidersService } from '../providers/providers.service';
import { ServiceOfferingsService } from '../service-offerings/service-offerings.service';
import { FinishSetupDto } from './dto/finish-setup.dto';

/** An admin finishes setup for a provider who finds it hard, with what the
 * provider said. Every step is the provider's own step, so the plan limit,
 * the permit and the approval rules stay the same. */
@Injectable()
export class ProviderSetupService {
  constructor(
    private prisma: PrismaService,
    private providers: ProvidersService,
    private offerings: ServiceOfferingsService,
    private notifications: NotificationsService,
    private auditLog: AuditLogService,
  ) {}

  async finish(userId: string, adminId: string, dto: FinishSetupDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { role: true, status: true } });
    if (!user) throw new NotFoundException('Account not found');
    if (user.role !== 'PROVIDER' || user.status !== 'ACTIVE') {
      throw new BadRequestException('This is not an active provider account.');
    }
    const state = await this.providers.getOnboardingState(userId);
    if (state.onboardingStep === 'COMPLETED' || state.onboardingStep === 'VERIFICATION') {
      throw new ConflictException('This provider already finished setup.');
    }

    if (!state.providerType) await this.providers.selectProviderType(userId, { providerType: 'INDIVIDUAL' });
    await this.providers.updateOnboardingProfile(userId, {
      businessName: dto.businessName,
      bio: dto.bio?.trim() || undefined,
      phone: dto.phone?.trim() || undefined,
    });
    // A second try after a refusal finds the services the first one saved.
    const saved = new Map((await this.offerings.findMine(userId)).map((offering) => [offering.serviceId, offering.id]));
    for (const { serviceId, ...details } of dto.services) {
      const id = saved.get(serviceId);
      if (id) await this.offerings.update(userId, id, details);
      else await this.offerings.create(userId, { serviceId, ...details });
    }
    await this.providers.setLocation(userId, dto.location);
    const provider = await this.providers.completeOnboarding(userId);
    const online = provider.onboardingStep === 'COMPLETED';

    await this.auditLog.log(adminId, 'PROVIDER_SETUP_FINISHED', 'Provider', provider.id, { userId, online });
    if (online) {
      await this.notifications.notify({
        userId,
        type: 'SYSTEM_ANNOUNCEMENT',
        title: 'Your page is online',
        body: 'We finished your setup with what you told us. Check your services and prices, and add photos of your work.',
        data: { setupDone: true, link: '/provider/offerings', providerId: provider.id },
      });
    }
    return { providerId: provider.id, online };
  }
}
