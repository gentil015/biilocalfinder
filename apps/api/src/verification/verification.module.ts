import { Module, OnModuleInit } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { FilesModule } from '../files/files.module';
import { TrustSafetyModule } from '../trust-safety/trust-safety.module';
import { VerificationService } from './verification.service';
import { LicencesService } from './licences.service';
import { ContactVerificationService } from './contact-verification.service';
import {
  AdminVerificationController,
  ContactVerificationController,
  ProviderLicencesController,
  ProviderVerificationController,
} from './verification.controller';
import { ScheduledTasksService } from '../common/services/scheduled-tasks.service';

@Module({
  imports: [
    NotificationsModule,
    FilesModule,
    TrustSafetyModule,
  ],
  controllers: [ProviderVerificationController, ProviderLicencesController, ContactVerificationController, AdminVerificationController],
  providers: [
    VerificationService,
    LicencesService,
    ContactVerificationService,
  ],
  exports: [VerificationService],
})
export class VerificationModule implements OnModuleInit {
  constructor(
    private licences: LicencesService,
    private verification: VerificationService,
    private tasks: ScheduledTasksService,
  ) {}

  onModuleInit() {
    // Hides work with an ended permit.
    this.tasks.register('permit-sweep', { everyMinutes: 60 }, () => this.licences.sweep());
    // Marks lapsed approvals as EXPIRED, which also removes the badge and the
    // search boost, and sends "expires soon" reminders.
    this.tasks.register('verification-sweep', { dailyAtUtc: '02:00' }, () => this.verification.sweepExpired());
  }
}
