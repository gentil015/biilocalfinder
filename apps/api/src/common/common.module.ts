import { Global, Module } from '@nestjs/common';
import { AuditLogService } from './services/audit-log.service';
import { ScheduledTasksService } from './services/scheduled-tasks.service';
import { PasswordGuardService } from './services/password-guard.service';
import { HealthController } from './health.controller';
import { WorkspaceContextService } from './workspace/workspace-context.service';
import { LaunchRegionsController } from './launch-regions.controller';
import { ReferralsController } from './referrals.controller';
import { AnalyticsEventsController } from './analytics-events.controller';
import { WaitlistController } from './waitlist.controller';

@Global()
@Module({
  controllers: [HealthController, LaunchRegionsController, WaitlistController, ReferralsController, AnalyticsEventsController],
  providers: [AuditLogService, ScheduledTasksService, WorkspaceContextService, PasswordGuardService],
  exports: [AuditLogService, ScheduledTasksService, WorkspaceContextService, PasswordGuardService],
})
export class CommonModule {}
