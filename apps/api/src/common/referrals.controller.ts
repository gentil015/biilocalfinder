import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { isFeatureEnabled } from './feature-flags';
import { randomBytes } from 'crypto';
import { Throttle } from '@nestjs/throttler';
import { TrackReferralDto } from './dto/growth.dto';

/** How long after signing up a friend's code still counts. */
const NEW_FOR = 7 * 24 * 60 * 60 * 1000;

function makeCode() { return randomBytes(4).toString('hex').toUpperCase(); }

@Controller('referrals')
export class ReferralsController {
  constructor(private prisma: PrismaService) {}

  @UseGuards(JwtAuthGuard)
  @Post('me/code')
  async myCode(@Req() req: any) {
    if (!isFeatureEnabled('REFERRALS')) return { disabled: true };
    const userId = req.user.id;
    const existing = await this.prisma.referralCode.findUnique({ where: { userId } as any });
    if (existing) return existing;
    for (let i=0;i<5;i++) {
      try { return await this.prisma.referralCode.create({ data: { userId, code: makeCode() } as any }); } catch {}
    }
    return await this.prisma.referralCode.create({ data: { userId, code: makeCode()+Date.now().toString(36).slice(-2).toUpperCase() } as any });
  }

  @UseGuards(JwtAuthGuard)
  @Get('me/stats')
  async stats(@Req() req: any) {
    if (!isFeatureEnabled('REFERRALS')) return { disabled: true };
    const userId = req.user.id;
    const code = await this.prisma.referralCode.findUnique({ where: { userId } as any });
    const [total, booked] = await Promise.all([
      this.prisma.referral.count({ where: { referrerUserId: userId } }),
      // Friends who had a job done, as a client.
      this.prisma.referral.count({
        where: { referrerUserId: userId, referee: { clientProfile: { is: { bookings: { some: { status: 'COMPLETED' } } } } } },
      }),
    ]);
    return { code: code?.code ?? null, total, booked, link: code ? `https://biilocalfinder.com/register?ref=${code.code}` : null };
  }

  // The referee is whoever is signed in. Taking the id from the body let
  // anyone attribute any account to their own code.
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @UseGuards(JwtAuthGuard)
  @Post('track')
  async track(@Req() req: any, @Body() body: TrackReferralDto) {
    if (!isFeatureEnabled('REFERRALS')) return { disabled: true };
    const refereeUserId = req.user.id;
    const code = body.code.trim().toUpperCase();
    if (!code) return { ok: false };
    const ref = await this.prisma.referralCode.findUnique({ where: { code } as any });
    if (!ref || ref.userId === refereeUserId) return { ok: false };
    // Only someone who just joined was invited; an old account was already here.
    const joined = await this.prisma.user.count({ where: { id: refereeUserId, createdAt: { gte: new Date(Date.now() - NEW_FOR) } } });
    if (!joined) return { ok: false };
    try {
      await this.prisma.referral.create({ data: { referrerUserId: ref.userId, refereeUserId, referralCodeId: ref.id, status: 'SIGNED_UP' } as any });
      return { ok: true };
    } catch { return { ok: true, deduped: true }; }
  }
}
