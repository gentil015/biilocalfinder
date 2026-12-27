import { Module } from '@nestjs/common';
import { PortfolioController } from './portfolio.controller';
import { PortfolioService } from './portfolio.service';
import { NewWorkProcessor } from './new-work.processor';
import { NotificationsModule } from '../notifications/notifications.module';
import { FilesModule } from '../files/files.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';

@Module({
  imports: [SubscriptionsModule, FilesModule, NotificationsModule],
  controllers: [PortfolioController],
  providers: [PortfolioService, NewWorkProcessor],
})
export class PortfolioModule {}
