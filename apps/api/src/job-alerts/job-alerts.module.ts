import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { QuotesModule } from '../quotes/quotes.module';
import { ServiceRequestsModule } from '../service-requests/service-requests.module';
import { JobAlertsController, WhatsAppWebhookController } from './job-alerts.controller';
import { JobAlertsService } from './job-alerts.service';

@Module({
  imports: [NotificationsModule, QuotesModule, ServiceRequestsModule],
  controllers: [JobAlertsController, WhatsAppWebhookController],
  providers: [JobAlertsService],
})
export class JobAlertsModule {}
