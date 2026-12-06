import { Module } from '@nestjs/common';
import { VerificationModule } from '../verification/verification.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AdminVerificationBadgeService } from './admin-verification-badge.service';

@Module({
  imports: [VerificationModule],
  controllers: [AdminController],
  providers: [AdminService, AdminVerificationBadgeService],
})
export class AdminModule {}
