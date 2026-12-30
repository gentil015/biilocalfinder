import { Module } from '@nestjs/common';
import { BookingsModule } from '../bookings/bookings.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { RegularController } from './regular.controller';
import { RegularService } from './regular.service';

@Module({ imports: [BookingsModule, NotificationsModule], controllers: [RegularController], providers: [RegularService], exports: [RegularService] })
export class RegularModule {}
