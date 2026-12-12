import { Module } from '@nestjs/common';
import { MessagingController } from './messaging.controller';
import { MessagingAiController } from './messaging-ai.controller';
import { MessagingService } from './messaging.service';
import { MessagingAiService } from './messaging-ai.service';
import { MessagingGateway } from './messaging.gateway';
import { NotificationsModule } from '../notifications/notifications.module';
import { FilesModule } from '../files/files.module';
import { JwtModule } from '@nestjs/jwt';

@Module({
  imports: [JwtModule.register({}), NotificationsModule, FilesModule],
  controllers: [MessagingController, MessagingAiController],
  providers: [MessagingService, MessagingAiService, MessagingGateway],
  exports: [MessagingService],
})
export class MessagingModule {}
