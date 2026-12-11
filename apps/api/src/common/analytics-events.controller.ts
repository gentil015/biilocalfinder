import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { normalizeCountryCode } from './country';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { Roles } from './decorators/roles.decorator';

const ALLOWED = new Set(['campaign_page_view','registration_started','registration_completed','customer_registered','provider_registered','provider_profile_completed','referral_link_created','referral_link_shared','referral_registration_completed','service_search','service_category_view','provider_contact_initiated','waitlist_joined']);

@Controller('analytics-events')
export class AnalyticsEventsController {
  constructor(private prisma: PrismaService) {}

  @Post()
  async ingest(@Body() body: any) {
    const name = String(body?.name || '');
    if (!ALLOWED.has(name)) return { ok: false };
    const countryCode = body?.countryCode ? normalizeCountryCode(body.countryCode) : null;
    await this.prisma.analyticsEvent.create({ data: {
      name,
      userId: body?.userId ?? null,
      countryCode,
      sessionId: body?.sessionId?.slice(0,100) ?? null,
      refCode: body?.refCode?.slice(0,40) ?? null,
      utmSource: body?.utmSource?.slice(0,100) ?? null,
      utmMedium: body?.utmMedium?.slice(0,100) ?? null,
      utmCampaign: body?.utmCampaign?.slice(0,100) ?? null,
      utmContent: body?.utmContent?.slice(0,100) ?? null,
      utmTerm: body?.utmTerm?.slice(0,100) ?? null,
      landingPage: body?.landingPage?.slice(0,200) ?? null,
      meta: body?.meta ?? undefined,
    } as any });
    return { ok: true };
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Get('admin/summary')
  async summary(@Query('days') days = '30') {
    const n = Math.min(90, Math.max(1, Number(days) || 30));
    const since = new Date(Date.now() - n*86400000);
    const where = { createdAt: { gte: since } } as any;
    const [total, byCountry, byName] = await Promise.all([
      this.prisma.analyticsEvent.count({ where }),
      this.prisma.analyticsEvent.groupBy({ by: ['countryCode'], where, _count: { _all: true } }),
      this.prisma.analyticsEvent.groupBy({ by: ['name'], where, _count: { _all: true } }),
    ]);
    return { total, since, byCountry, byName };
  }
}
