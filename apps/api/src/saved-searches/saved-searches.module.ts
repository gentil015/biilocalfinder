import { Module } from '@nestjs/common';
import { SavedSearchesController } from './saved-searches.controller';
import { SavedSearchesService } from './saved-searches.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { EngagementSweepProcessor } from './engagement-sweep.processor';

@Module({
  imports: [
    NotificationsModule,
  ],
  controllers: [SavedSearchesController],
  providers: [SavedSearchesService, EngagementSweepProcessor],
  exports: [SavedSearchesService],
})
export class SavedSearchesModule {}
