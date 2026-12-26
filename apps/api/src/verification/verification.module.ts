import { Logger, Module, OnModuleInit } from '@nestjs/common';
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
import { runInBackground } from '../common/utils/background';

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
  private readonly logger = new Logger(VerificationModule.name);

  constructor(
    private licences: LicencesService,
    private verification: VerificationService,
    private tasks: ScheduledTasksService,
  ) {}

  onModuleInit() {
    // Hiding work with an ended permit must not wait for the daily sweep.
    runInBackground(this.logger, 'The permit sweep', () => this.licences.sweep());
    // Marks lapsed approvals as EXPIRED, which also removes the badge and the
    // search boost, and sends "expires soon" reminders.
    this.tasks.register('verification-sweep', { dailyAtUtc: '02:00' }, async () => {
      await this.licences.sweep();
      await this.verification.sweepExpired();
    });
  }
}
