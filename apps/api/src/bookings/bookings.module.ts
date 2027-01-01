import { Module } from '@nestjs/common';
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';
import { BookingStateMachine } from './booking-state-machine';
import { NotificationsModule } from '../notifications/notifications.module';
import { PersonalizationModule } from '../personalization/personalization.module';
import { MessagingModule } from '../messaging/messaging.module';
import { BookingReminderProcessor } from './booking-reminder.processor';

@Module({
  imports: [
    NotificationsModule,
    PersonalizationModule,
    MessagingModule,
  ],
  controllers: [BookingsController],
  providers: [BookingsService, BookingStateMachine, BookingReminderProcessor],
  exports: [BookingsService, BookingStateMachine],
})
export class BookingsModule {}
