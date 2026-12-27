import { Module } from '@nestjs/common';
import { SavedSearchesController } from './saved-searches.controller';
import { SavedSearchesService } from './saved-searches.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { WeeklyGoalModule } from '../weekly-goal/weekly-goal.module';
import { EngagementSweepProcessor } from './engagement-sweep.processor';

@Module({
  imports: [
    NotificationsModule,
    WeeklyGoalModule,
  ],
  controllers: [SavedSearchesController],
  providers: [SavedSearchesService, EngagementSweepProcessor],
  exports: [SavedSearchesService],
})
export class SavedSearchesModule {}
