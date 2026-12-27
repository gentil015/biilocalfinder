import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { AdvertResultsService } from './advert-results.service';
import { FindSomeoneService } from './find-someone.service';
import { AdminGrowthController, FindSomeoneController } from './growth.controller';

@Module({
  imports: [NotificationsModule],
  controllers: [FindSomeoneController, AdminGrowthController],
  providers: [FindSomeoneService, AdvertResultsService],
})
export class GrowthModule {}
