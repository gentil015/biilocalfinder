import { Module } from '@nestjs/common';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { MockPaymentGateway } from './mock-payment.gateway';
import { PesapalPaymentGateway } from './pesapal-payment.gateway';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { ProviderContextModule } from '../providers/provider-context.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [SubscriptionsModule, ProviderContextModule, NotificationsModule],
  controllers: [PaymentsController],
  providers: [PaymentsService, MockPaymentGateway, PesapalPaymentGateway],
  exports: [PaymentsService],
})
export class PaymentsModule {}
