import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { isFeatureEnabled } from './feature-flags';
import { randomBytes } from 'crypto';

function makeCode() { return randomBytes(4).toString('hex').toUpperCase(); }

@Controller('referrals')
export class ReferralsController {
  constructor(private prisma: PrismaService) {}

  @UseGuards(JwtAuthGuard)
  @Post('me/code')
  async myCode(@Req() req: any) {
    if (!isFeatureEnabled('REFERRALS')) return { disabled: true };
    const userId = req.user.sub;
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
    const userId = req.user.sub;
    const code = await this.prisma.referralCode.findUnique({ where: { userId } as any });
    const total = await this.prisma.referral.count({ where: { referrerUserId: userId } as any });
    return { code: code?.code ?? null, total, link: code ? `https://biilocalfinder.com/register?ref=${code.code}` : null };
  }

  @Post('track')
  async track(@Body() body: { code?: string; refereeUserId?: string }) {
    if (!isFeatureEnabled('REFERRALS')) return { disabled: true };
    const code = (body.code||'').trim().toUpperCase();
    if (!code || !body.refereeUserId) return { ok: false };
    const ref = await this.prisma.referralCode.findUnique({ where: { code } as any });
    if (!ref || ref.userId === body.refereeUserId) return { ok: false };
    try {
      await this.prisma.referral.create({ data: { referrerUserId: ref.userId, refereeUserId: body.refereeUserId, referralCodeId: ref.id, status: 'SIGNED_UP' } as any });
      return { ok: true };
    } catch { return { ok: true, deduped: true }; }
  }
}
