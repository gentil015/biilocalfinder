import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { normalizeCountryCode } from './country';
import { isFeatureEnabled } from './feature-flags';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from './decorators/current-user.decorator';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import { JoinWaitlistDto } from './dto/growth.dto';

@Controller('waitlist')
export class WaitlistController {
  constructor(private prisma: PrismaService) {}

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @UseGuards(OptionalJwtAuthGuard)
  @Post()
  async join(@CurrentUser() user: { id: string } | null, @Body() body: JoinWaitlistDto) {
    if (!isFeatureEnabled('GLOBAL_REGISTRATION') && !isFeatureEnabled('GLOBAL_LANDING')) {
      return { ok: true, disabled: true };
    }
    const countryCode = normalizeCountryCode(body.countryCode ?? 'RW');
    const city = (body.city ?? '').trim().slice(0, 80) || 'Unknown';
    const role = body.role === 'provider' ? 'provider' : 'customer';
    const email = body.email ?? null;
    const userId = user?.id ?? null;
    if (!email && !userId) return { ok: false };
    const existing = await this.prisma.waitlistEntry.findFirst({ where: { ...(email ? { email } : { userId }), countryCode, city, role } as any });
    if (existing) return { ok: true };
    await this.prisma.waitlistEntry.create({ data: { email, userId, countryCode, city, role } as any });
    return { ok: true };
  }
}
