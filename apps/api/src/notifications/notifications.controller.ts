import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { NotificationCategory } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { NotificationsService } from './notifications.service';
import { UpdatePreferenceDto } from './dto/update-preference.dto';
import { RegisterPushSubscriptionDto } from './dto/register-push-subscription.dto';
import { RegisterExpoPushSubscriptionDto } from './dto/register-expo-push-subscription.dto';
import { UpdateNotificationSettingsDto } from './dto/update-notification-settings.dto';
import { AdminBroadcastDto } from './dto/admin-broadcast.dto';
import { UpdateEngagementCampaignDto } from './dto/update-engagement-campaign.dto';
import { EngagementCampaignService } from './engagement-campaign.service';

@ApiTags('notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(
    private notificationsService: NotificationsService,
    private engagementCampaigns: EngagementCampaignService,
  ) {}

  @Get()
  findMine(
    @CurrentUser() user: { id: string },
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('category') category?: string,
    @Query('unreadOnly') unreadOnly?: string,
    @Query('archived') archived?: string,
    @Query('remindersOnly') remindersOnly?: string,
  ) {
    const parsedCategory = Object.values(NotificationCategory).includes(category as NotificationCategory)
      ? (category as NotificationCategory)
      : undefined;
    return this.notificationsService.findMine(
      user.id,
      Number(page) || 1,
      Number(limit) || 20,
      {
        ...(parsedCategory ? { category: parsedCategory } : {}),
        ...(unreadOnly === 'true' ? { unreadOnly: true } : {}),
        ...(archived === 'true' ? { archived: true } : {}),
        ...(remindersOnly === 'true' ? { remindersOnly: true } : {}),
      },
    );
  }

  @Get('settings')
  getSettings(@CurrentUser() user: { id: string }) {
    return this.notificationsService.getNotificationSettings(user.id);
  }

  @Patch('settings')
  updateSettings(@CurrentUser() user: { id: string }, @Body() dto: UpdateNotificationSettingsDto) {
    return this.notificationsService.updateNotificationSettings(user.id, dto);
  }

  @Get('admin/deliveries')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  getDeliveries(@Query('userId') userId?: string) {
    return this.notificationsService.getDeliveryAnalytics(userId);
  }

  @Get('admin/engagement')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  getEngagementAnalytics(@Query('days') days?: string) {
    return this.notificationsService.getEngagementAnalytics(Number(days) || 30);
  }

  @Get('admin/reminders')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  getReminderMonitoring() {
    return this.notificationsService.getReminderMonitoring();
  }

  @Post('admin/broadcast')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  broadcast(@Body() dto: AdminBroadcastDto) {
    return this.notificationsService.broadcast(dto);
  }

  @Patch('read-all')
  markAllRead(@CurrentUser() user: { id: string }) {
    return this.notificationsService.markAllRead(user.id);
  }

  @Get('preferences')
  getPreferences(@CurrentUser() user: { id: string }) {
    return this.notificationsService.getPreferences(user.id);
  }

  @Patch('preferences')
  updatePreference(@CurrentUser() user: { id: string }, @Body() dto: UpdatePreferenceDto) {
    return this.notificationsService.updatePreference(user.id, dto);
  }

  @Post('push-subscriptions')
  registerPush(@CurrentUser() user: { id: string }, @Body() dto: RegisterPushSubscriptionDto) {
    return this.notificationsService.registerPushSubscription(user.id, dto);
  }

  @Delete('push-subscriptions')
  removePush(@CurrentUser() user: { id: string }, @Body('endpoint') endpoint: string) {
    return this.notificationsService.removePushSubscription(user.id, endpoint);
  }

  @Post('expo-push-subscriptions')
  registerExpoPush(@CurrentUser() user: { id: string }, @Body() dto: RegisterExpoPushSubscriptionDto) {
    return this.notificationsService.registerExpoPushSubscription(user.id, dto);
  }

  @Delete('expo-push-subscriptions')
  removeExpoPush(@CurrentUser() user: { id: string }, @Body('token') token: string) {
    return this.notificationsService.removeExpoPushSubscription(user.id, token);
  }

  @Patch(':id/read')
  markRead(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.notificationsService.markRead(id, user.id);
  }

  @Post(':id/click')
  trackClick(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.notificationsService.trackClick(id, user.id);
  }

  @Patch(':id/archive')
  archive(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.notificationsService.archive(id, user.id);
  }

  @Delete(':id')
  remove(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.notificationsService.remove(id, user.id);
  }

  @Get('admin/engagement-campaigns')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  listEngagementCampaigns() {
    return this.engagementCampaigns.list();
  }

  @Patch('admin/engagement-campaigns/:key')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  updateEngagementCampaign(@Param('key') key: string, @Body() dto: UpdateEngagementCampaignDto) {
    return this.engagementCampaigns.update(key, dto);
  }
}
