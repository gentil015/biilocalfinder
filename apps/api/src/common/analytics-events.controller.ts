import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { normalizeCountryCode } from './country';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { Roles } from './decorators/roles.decorator';
import { CurrentUser } from './decorators/current-user.decorator';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import { Throttle } from '@nestjs/throttler';
import { AnalyticsEventDto } from './dto/growth.dto';

const MAX_META_BYTES = 2_000;
const ALLOWED = new Set(['campaign_page_view','registration_started','registration_completed','customer_registered','provider_registered','provider_profile_completed','referral_link_created','referral_link_shared','referral_registration_completed','service_search','service_category_view','provider_contact_initiated','waitlist_joined','signed_in']);

@Controller('analytics-events')
export class AnalyticsEventsController {
  constructor(private prisma: PrismaService) {}

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @UseGuards(OptionalJwtAuthGuard)
  @Post()
  async ingest(@CurrentUser() user: { id: string } | null, @Body() body: AnalyticsEventDto) {
    if (!ALLOWED.has(body.name)) return { ok: false };
    if (body.meta && JSON.stringify(body.meta).length > MAX_META_BYTES) return { ok: false };
    await this.prisma.analyticsEvent.create({
      data: {
        name: body.name,
        userId: user?.id ?? null,
        countryCode: body.countryCode ? normalizeCountryCode(body.countryCode) : null,
        sessionId: body.sessionId ?? null,
        refCode: body.refCode ?? null,
        utmSource: body.utmSource ?? null,
        utmMedium: body.utmMedium ?? null,
        utmCampaign: body.utmCampaign ?? null,
        utmContent: body.utmContent ?? null,
        utmTerm: body.utmTerm ?? null,
        landingPage: body.landingPage ?? null,
        meta: body.meta ?? undefined,
      } as any,
    });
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
