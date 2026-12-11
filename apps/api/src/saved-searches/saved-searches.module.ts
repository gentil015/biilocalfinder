import { Logger, Module, OnModuleInit } from '@nestjs/common';
import { BullModule, InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { SavedSearchesController } from './saved-searches.controller';
import { SavedSearchesService } from './saved-searches.service';
import { SavedSearchSweepProcessor, SAVED_SEARCH_QUEUE } from './saved-search-sweep.processor';
import { NotificationsModule } from '../notifications/notifications.module';
import { EngagementSweepProcessor, ENGAGEMENT_QUEUE } from './engagement-sweep.processor';

@Module({
  imports: [
    NotificationsModule,
    BullModule.registerQueue({ name: SAVED_SEARCH_QUEUE }, { name: ENGAGEMENT_QUEUE }),
  ],
  controllers: [SavedSearchesController],
  providers: [SavedSearchesService, EngagementSweepProcessor],
  exports: [SavedSearchesService],
})
export class SavedSearchesModule implements OnModuleInit {
  private readonly logger = new Logger(SavedSearchesModule.name);

  constructor(@InjectQueue(SAVED_SEARCH_QUEUE) private queue: Queue) {}

  async onModuleInit() {
    try {
      await this.queue.removeJobScheduler('saved-search-daily-sweep');
    } catch (err) {
      this.logger.warn('Could not remove the legacy saved-search scheduler', err as Error);
    }
  }
}
