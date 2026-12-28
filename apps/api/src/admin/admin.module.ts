import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { VerificationModule } from '../verification/verification.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AdminVerificationBadgeService } from './admin-verification-badge.service';
import { UsersModule } from '../users/users.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';

@Module({
  imports: [AuthModule, VerificationModule, SubscriptionsModule, UsersModule],
  controllers: [AdminController],
  providers: [AdminService, AdminVerificationBadgeService],
})
export class AdminModule {}
