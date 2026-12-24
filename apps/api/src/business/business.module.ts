import { Module } from '@nestjs/common';
import { BookingsModule } from '../bookings/bookings.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { QuotesModule } from '../quotes/quotes.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { AgencyService } from './agency.service';
import { BusinessController, DocumentsController } from './business.controller';
import { BusinessToolsService } from './business-tools.service';
import { DocumentsService } from './documents.service';
import { PlanningService } from './planning.service';

/** Tools for running a business here. What each plan allows: docs/BUSINESS_TOOLS.md. */
@Module({
  imports: [SubscriptionsModule, NotificationsModule, BookingsModule, QuotesModule],
  controllers: [BusinessController, DocumentsController],
  providers: [BusinessToolsService, PlanningService, AgencyService, DocumentsService],
})
export class BusinessModule {}
