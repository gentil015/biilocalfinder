import { Logger, Module, OnModuleInit } from '@nestjs/common';
import { BullModule, InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { SavedSearchesController } from './saved-searches.controller';
import { SavedSearchesService } from './saved-searches.service';
import { SavedSearchSweepProcessor, SAVED_SEARCH_QUEUE } from './saved-search-sweep.processor';
import { NotificationsModule } from '../notifications/notifications.module';
import { EngagementSweepProcessor, ENGAGEMENT_QUEUE } from './engagement-sweep.processor';
import { runInBackground } from '../common/utils/background';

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

  onModuleInit() {
    runInBackground(this.logger, 'Removing the legacy saved-search schedule', async () => {
      await this.queue.removeJobScheduler('saved-search-daily-sweep');
    });
  }
}
