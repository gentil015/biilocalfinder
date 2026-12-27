import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { HomeRemindersController } from './home-reminders.controller';
import { HomeRemindersService } from './home-reminders.service';

@Module({ imports: [NotificationsModule], controllers: [HomeRemindersController], providers: [HomeRemindersService] })
export class HomeRemindersModule {}
