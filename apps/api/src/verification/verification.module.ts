import { Logger, Module, OnModuleInit } from '@nestjs/common';
import { BullModule, InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { NotificationsModule } from '../notifications/notifications.module';
import { FilesModule } from '../files/files.module';
import { TrustSafetyModule } from '../trust-safety/trust-safety.module';
import { VERIFICATION_QUEUE } from './verification.constants';
import { VerificationService } from './verification.service';
import { ContactVerificationService } from './contact-verification.service';
import { VerificationSweepProcessor } from './verification-sweep.processor';
import {
  AdminVerificationController,
  ContactVerificationController,
  ProviderVerificationController,
} from './verification.controller';
import { runInBackground } from '../common/utils/background';

@Module({
  imports: [
    NotificationsModule,
    FilesModule,
    TrustSafetyModule,
    BullModule.registerQueue({ name: VERIFICATION_QUEUE }),
  ],
  controllers: [ProviderVerificationController, ContactVerificationController, AdminVerificationController],
  providers: [
    VerificationService,
    ContactVerificationService,
    VerificationSweepProcessor,
  ],
  exports: [VerificationService],
})
export class VerificationModule implements OnModuleInit {
  private readonly logger = new Logger(VerificationModule.name);

  constructor(@InjectQueue(VERIFICATION_QUEUE) private queue: Queue) {}

  onModuleInit() {
    runInBackground(this.logger, 'Scheduling the daily verification sweep', async () => {
      // Idempotent: the same scheduler id is upserted on every boot, so
      // running several API instances never multiplies the job.
      await this.queue.upsertJobScheduler('verification-daily-sweep', { pattern: '0 2 * * *' }, { name: 'sweep' });
    });
  }
}
