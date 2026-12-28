import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { FaultsController } from './faults.controller';
import { FaultsService } from './faults.service';

@Module({
  imports: [NotificationsModule],
  controllers: [FaultsController],
  providers: [FaultsService],
})
export class FaultsModule {}
