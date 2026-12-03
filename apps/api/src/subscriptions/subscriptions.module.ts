import { Module } from '@nestjs/common';
import { SubscriptionsController } from './subscriptions.controller';
import { SubscriptionsService } from './subscriptions.service';
import { ProviderContextModule } from '../providers/provider-context.module';
import { CommonModule } from '../common/common.module';

@Module({
  imports: [ProviderContextModule, CommonModule],
  controllers: [SubscriptionsController],
  providers: [SubscriptionsService],
  exports: [SubscriptionsService],
})
export class SubscriptionsModule {}
