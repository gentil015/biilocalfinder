import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequireWorkspacePermission } from '../common/workspace/require-workspace-permission.decorator';
import { WeeklyGoalService } from './weekly-goal.service';

@ApiTags('weekly-goal')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('weekly-goal')
export class WeeklyGoalController {
  constructor(private goals: WeeklyGoalService) {}

  @RequireWorkspacePermission('analytics.view')
  @Get()
  mine(@CurrentUser() user: { id: string }) {
    return this.goals.forUser(user.id);
  }
}
