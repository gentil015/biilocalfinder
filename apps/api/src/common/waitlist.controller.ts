import { Body, Controller, Post } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { normalizeCountryCode } from './country';
import { isFeatureEnabled } from './feature-flags';

@Controller('waitlist')
export class WaitlistController {
  constructor(private prisma: PrismaService) {}

  @Post()
  async join(@Body() body: { email?: string; userId?: string; countryCode?: string; city?: string; role?: string }) {
    if (!isFeatureEnabled('GLOBAL_REGISTRATION') && !isFeatureEnabled('GLOBAL_LANDING')) {
      return { ok: true, disabled: true };
    }
    const countryCode = normalizeCountryCode(body.countryCode ?? 'RW');
    const city = (body.city ?? '').trim().slice(0, 80) || 'Unknown';
    const role = body.role === 'provider' ? 'provider' : 'customer';
    const email = body.email?.trim().toLowerCase() || null;
    if (!email && !body.userId) return { ok: false };
    const existing = await this.prisma.waitlistEntry.findFirst({ where: { email: email ?? undefined, countryCode, city, role } as any });
    if (existing) return { ok: true, id: existing.id, deduped: true };
    const row = await this.prisma.waitlistEntry.create({ data: { email, userId: body.userId ?? null, countryCode, city, role } as any });
    return { ok: true, id: row.id };
  }
}
