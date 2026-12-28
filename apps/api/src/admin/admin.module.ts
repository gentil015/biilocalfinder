import { Module } from '@nestjs/common';
import { VerificationModule } from '../verification/verification.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AdminVerificationBadgeService } from './admin-verification-badge.service';
import { UsersModule } from '../users/users.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';

@Module({
  imports: [VerificationModule, SubscriptionsModule, UsersModule],
  controllers: [AdminController],
  providers: [AdminService, AdminVerificationBadgeService],
})
export class AdminModule {}
