import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { AdminPromiseController, PromiseController } from './promise.controller';
import { PromiseService } from './promise.service';

@Module({
  imports: [NotificationsModule],
  controllers: [PromiseController, AdminPromiseController],
  providers: [PromiseService],
})
export class PromiseModule {}
