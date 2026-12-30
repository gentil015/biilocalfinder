import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from '../auth/auth.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AdminService } from './admin.service';
import { AdminVerificationBadgeService } from './admin-verification-badge.service';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { ListAuditLogsQueryDto } from './dto/list-audit-logs-query.dto';
import { BusinessAnalyticsQueryDto } from './dto/business-analytics-query.dto';
import { AdminUpdateProviderDto } from './dto/admin-update-provider.dto';
import { AdminUnverifyProviderDto, AdminVerifyProviderDto } from './dto/admin-provider-verification.dto';
import { GrantAdminBadgeDto, RevokeAdminBadgeDto, SearchAdminBadgesQueryDto } from './dto/admin-badge.dto';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';

// Everything here is admin-only — categories/services, provider
// verification/reports/disputes each have their own admin-gated endpoints
// in their own modules; this controller covers what's left: platform
// analytics, user management, and the audit trail.
@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
@Controller('admin')
export class AdminController {
  constructor(
    private adminService: AdminService,
    private adminBadges: AdminVerificationBadgeService,
    private subscriptions: SubscriptionsService,
    private auth: AuthService,
  ) {}

  @Get('dashboard')
  dashboard() {
    return this.adminService.dashboard();
  }

  @Get('chat-journey')
  chatJourney(@Query() query: BusinessAnalyticsQueryDto) {
    return this.adminService.chatJourney(query);
  }

  @Get('business')
  business(@Query() query: BusinessAnalyticsQueryDto) {
    return this.adminService.businessAnalytics(query);
  }

  @Get('users')
  listUsers(@Query() query: ListUsersQueryDto) {
    return this.adminService.listUsers(query);
  }

  @Get('subscriptions')
  listSubscriptions(
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('providerType') providerType?: string,
    @Query('billingIssues') billingIssues?: string,
    @Query('page') page?: string,
  ) {
    return this.subscriptions.listAdminSubscriptions({ search, status, providerType, billingIssues, page });
  }

  @Get('users/:id')
  getUser(@Param('id') id: string) {
    return this.adminService.getUser(id);
  }

  @Patch('users/:id/suspend')
  suspend(@CurrentUser() admin: { id: string }, @Param('id') id: string) {
    return this.adminService.setUserStatus(admin.id, id, 'SUSPENDED');
  }

  @Patch('users/:id/activate')
  activate(@CurrentUser() admin: { id: string }, @Param('id') id: string) {
    return this.adminService.setUserStatus(admin.id, id, 'ACTIVE');
  }

  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('users/:id/password-code')
  passwordCode(@CurrentUser() admin: { id: string }, @Param('id', ParseUUIDPipe) id: string) {
    return this.auth.createResetCodeForPhoneAccount(admin.id, id);
  }

  @Delete('users/:id')
  deleteUser(@CurrentUser() admin: { id: string }, @Param('id') id: string) {
    return this.adminService.deleteUser(admin.id, id);
  }

  @Patch('providers/:id')
  updateProvider(
    @CurrentUser() admin: { id: string },
    @Param('id') id: string,
    @Body() dto: AdminUpdateProviderDto,
  ) {
    return this.adminService.updateProvider(admin.id, id, dto);
  }

  @Post('providers/:id/verify')
  verifyProvider(
    @CurrentUser() admin: { id: string },
    @Param('id') id: string,
    @Body() dto: AdminVerifyProviderDto,
  ) {
    return this.adminService.verifyProvider(admin.id, id, dto.note);
  }

  @Post('providers/:id/unverify')
  unverifyProvider(
    @CurrentUser() admin: { id: string },
    @Param('id') id: string,
    @Body() dto: AdminUnverifyProviderDto,
  ) {
    return this.adminService.unverifyProvider(admin.id, id, dto.reason);
  }

  @Get('verification-badges')
  searchVerificationBadges(@Query() query: SearchAdminBadgesQueryDto) {
    return this.adminBadges.search(query);
  }

  @Post('verification-badges/users/:userId')
  grantUserVerificationBadge(
    @CurrentUser() admin: { id: string },
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: GrantAdminBadgeDto,
  ) {
    return this.adminBadges.grantUserBadge(admin.id, userId, dto.reason);
  }

  @Post('verification-badges/users/:userId/revoke')
  revokeUserVerificationBadge(
    @CurrentUser() admin: { id: string },
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: RevokeAdminBadgeDto,
  ) {
    return this.adminBadges.revokeUserBadge(admin.id, userId, dto.reason);
  }

  @Post('verification-badges/providers/:providerId')
  grantProviderVerificationBadge(
    @CurrentUser() admin: { id: string },
    @Param('providerId', ParseUUIDPipe) providerId: string,
    @Body() dto: GrantAdminBadgeDto,
  ) {
    return this.adminBadges.grantProviderBadge(admin.id, providerId, dto.reason);
  }

  @Post('verification-badges/providers/:providerId/revoke')
  revokeProviderVerificationBadge(
    @CurrentUser() admin: { id: string },
    @Param('providerId', ParseUUIDPipe) providerId: string,
    @Body() dto: RevokeAdminBadgeDto,
  ) {
    return this.adminBadges.revokeProviderBadge(admin.id, providerId, dto.reason);
  }

  @Get('audit-logs')
  auditLogs(@Query() query: ListAuditLogsQueryDto) {
    return this.adminService.auditLogs(query);
  }
}
