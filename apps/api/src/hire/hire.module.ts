import { Module } from '@nestjs/common';
import { BookingsModule } from '../bookings/bookings.module';
import { MessagingModule } from '../messaging/messaging.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { QuotesModule } from '../quotes/quotes.module';
import { HireController } from './hire.controller';
import { HireService } from './hire.service';

@Module({ imports: [BookingsModule, MessagingModule, NotificationsModule, QuotesModule], controllers: [HireController], providers: [HireService] })
export class HireModule {}
