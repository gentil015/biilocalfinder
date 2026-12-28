import { Module } from '@nestjs/common';
import { ReviewsController } from './reviews.controller';
import { PastClientsController } from './past-clients.controller';
import { PastClientsService } from './past-clients.service';
import { ReviewsService } from './reviews.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { FilesModule } from '../files/files.module';

@Module({
  imports: [NotificationsModule, FilesModule],
  controllers: [ReviewsController, PastClientsController],
  providers: [ReviewsService, PastClientsService],
  exports: [ReviewsService],
})
export class ReviewsModule {}
