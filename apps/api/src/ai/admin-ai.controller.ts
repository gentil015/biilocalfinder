import { Body, Controller, Get, Patch, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AiSettingsService } from './ai.settings.service';
import { AiGatewayService } from './ai.gateway.service';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('admin-ai')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
@Controller('admin/ai')
export class AdminAiController {
  constructor(private settings: AiSettingsService, private gateway: AiGatewayService, private prisma: PrismaService) {}

  @Get('settings')
  async getSettings() {
    const settings = await this.settings.get();
    return { settings, providers: this.gateway.listProviders() };
  }

  @Patch('settings')
  async updateSettings(@CurrentUser() admin: { id: string }, @Body() body: any) {
    const settings = await this.settings.update(body || {}, admin.id);
    return { settings, providers: this.gateway.listProviders() };
  }

  @Get('usage')
  async usage(@Query('days') daysRaw?: string) {
    const days = Math.min(90, Math.max(1, Number(daysRaw) || 30));
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const where = { createdAt: { gte: since } } as any;
    const [total, errors, byProvider, byTask, recentErrors] = await Promise.all([
      (this.prisma as any).aiUsageLog.count({ where }).catch(() => 0),
      (this.prisma as any).aiUsageLog.count({ where: { ...where, status: 'error' } }).catch(() => 0),
      (this.prisma as any).aiUsageLog.groupBy({ by: ['provider'], where, _count: { _all: true } }).catch(() => []),
      (this.prisma as any).aiUsageLog.groupBy({ by: ['taskType'], where, _count: { _all: true } }).catch(() => []),
      (this.prisma as any).aiUsageLog.findMany({ where: { ...where, status: 'error' }, orderBy: { createdAt: 'desc' }, take: 20 }).catch(() => []),
    ]);
    return { days, since, total, errors, byProvider, byTask, recentErrors };
  }
}
