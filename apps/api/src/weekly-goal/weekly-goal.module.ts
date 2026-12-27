import { Module } from '@nestjs/common';
import { ProviderContextModule } from '../providers/provider-context.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { WeeklyGoalController } from './weekly-goal.controller';
import { WeeklyGoalService } from './weekly-goal.service';

@Module({
  imports: [ProviderContextModule, SubscriptionsModule],
  controllers: [WeeklyGoalController],
  providers: [WeeklyGoalService],
  exports: [WeeklyGoalService],
})
export class WeeklyGoalModule {}
