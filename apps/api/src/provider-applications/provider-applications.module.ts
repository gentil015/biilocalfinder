import { Module } from '@nestjs/common';
import { AdminProviderApplicationsController, ProviderApplicationsController } from './provider-applications.controller';
import { ProviderApplicationsService } from './provider-applications.service';
import { ProviderSetupService } from './provider-setup.service';
import { ProvidersModule } from '../providers/providers.module';
import { ServiceOfferingsModule } from '../service-offerings/service-offerings.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { VerificationModule } from '../verification/verification.module';
import { TrustSafetyModule } from '../trust-safety/trust-safety.module';

// AuditLogService comes from
// CommonModule, which is @Global() and so needs no re-import here (this is why
// VerificationService can inject it without listing it either).
@Module({
  imports: [NotificationsModule, SubscriptionsModule, TrustSafetyModule, VerificationModule, ProvidersModule, ServiceOfferingsModule],
  controllers: [ProviderApplicationsController, AdminProviderApplicationsController],
  providers: [ProviderApplicationsService, ProviderSetupService],
  exports: [ProviderApplicationsService],
})
export class ProviderApplicationsModule {}