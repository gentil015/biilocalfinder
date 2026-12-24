import { Body, Controller, Get, Header, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ProviderType } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { WorkspaceScoped } from '../common/workspace/workspace-scoped.decorator';
import { PUBLIC_CATALOGUE_CACHE } from '../common/utils/cache-control';
import { SubscriptionsService } from './subscriptions.service';
import { AdminChangeSubscriptionDto, ChangeSubscriptionDto } from './dto/change-subscription.dto';
import { ManagePlanDto } from './dto/manage-plan.dto';
import { UpdatePlanRulesDto } from './dto/update-plan-rules.dto';

@ApiTags('subscriptions')
@Controller('subscriptions')
export class SubscriptionsController {
  constructor(private subscriptions: SubscriptionsService) {}

  @Header('Cache-Control', PUBLIC_CATALOGUE_CACHE)
  @Get('plans')
  plans(@Query('providerType') providerType?: ProviderType) {
    return this.subscriptions.plans(providerType);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @WorkspaceScoped()
  @Get('me')
  me(@CurrentUser() user: { id: string }) {
    return this.subscriptions.me(user.id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @WorkspaceScoped()
  @Get('me/usage')
  usage(@CurrentUser() user: { id: string }) {
    return this.subscriptions.usage(user.id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @WorkspaceScoped()
  @Get('me/history')
  history(@CurrentUser() user: { id: string }) {
    return this.subscriptions.history(user.id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @WorkspaceScoped()
  @Post('upgrade')
  upgrade(@CurrentUser() user: { id: string }, @Body() dto: ChangeSubscriptionDto) {
    return this.subscriptions.requestUpgrade(user.id, dto.planId);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @WorkspaceScoped()
  @Post('downgrade')
  downgrade(@CurrentUser() user: { id: string }, @Body() dto: ChangeSubscriptionDto) {
    return this.subscriptions.requestDowngrade(user.id, dto.planId);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Get('/admin/plans')
  adminPlans() {
    return this.subscriptions.allPlans();
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Post('/admin/plans')
  createPlan(@CurrentUser() admin: { id: string }, @Body() dto: ManagePlanDto) {
    return this.subscriptions.createPlan(admin.id, dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Patch('/admin/plans/:id')
  updatePlan(@CurrentUser() admin: { id: string }, @Param('id') id: string, @Body() dto: ManagePlanDto) {
    return this.subscriptions.updatePlan(admin.id, id, dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Patch('/admin/plans/:id/rules')
  updatePlanRules(@CurrentUser() admin: { id: string }, @Param('id') id: string, @Body() dto: UpdatePlanRulesDto) {
    return this.subscriptions.updatePlanRules(admin.id, id, dto.rules);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Patch('/admin/subscriptions/:providerId')
  adminChange(
    @CurrentUser() admin: { id: string },
    @Param('providerId') providerId: string,
    @Body() dto: AdminChangeSubscriptionDto,
  ) {
    return this.subscriptions.changeProviderPlan(
      admin.id,
      providerId,
      dto.planId,
      dto.status ?? 'ACTIVE',
      dto.endDate ? new Date(dto.endDate) : undefined,
    );
  }
}
