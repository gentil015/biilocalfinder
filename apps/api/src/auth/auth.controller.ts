import { Body, Controller, Get, Post, UseGuards, Req, Res, UnauthorizedException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { AdminCodeDto } from './dto/admin-code.dto';
import { LoginDto } from './dto/login.dto';
import { GoogleAuthDto } from './dto/google-auth.dto';
import { GoogleLinkDto } from './dto/google-link.dto';
import { GoogleConnectDto } from './dto/google-connect.dto';
import { GoogleDisconnectDto } from './dto/google-disconnect.dto';
import { GoogleCompleteRegistrationDto } from './dto/google-complete-registration.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { RequestPasswordResetDto } from './dto/request-password-reset.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { GoogleAuthService } from './google-auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import {
  CSRF_COOKIE,
  REFRESH_COOKIE,
  clearSessionCookies,
  getCookie,
  newCsrfToken,
  setCsrfCookie,
  setSessionCookies,
} from './session-cookies';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private googleAuthService: GoogleAuthService,
  ) {}

  // Brute-force / credential-stuffing / signup-spam protection: these three
  // endpoints get a much tighter limit than the global 100/min default.
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('register')
  async register(@Body() dto: RegisterDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const session = await this.authService.register(dto);
    return this.sendSession(req, res, session);
  }

  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('login')
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const session = await this.authService.login(dto, this.deviceLabel(req), req.ip);
    return this.sendSession(req, res, session);
  }

  // The second step for an admin, after 403 with code=ADMIN_CODE_REQUIRED.
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('admin-code')
  async adminCode(@Body() dto: AdminCodeDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const session = await this.authService.loginWithAdminCode(dto.challenge, dto.code, this.deviceLabel(req));
    return this.sendSession(req, res, session);
  }

  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('google')
  async google(@Body() dto: GoogleAuthDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const identity = await this.googleAuthService.verifyIdToken(dto.idToken);
    const result = await this.authService.authenticateWithGoogle(identity, dto, this.deviceLabel(req));
    if (result && typeof result === 'object' && 'requiresOnboarding' in result) {
      return result;
    }
    return this.sendSession(req, res, result as any);
  }

  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('google/complete')
  async googleComplete(@Body() dto: GoogleCompleteRegistrationDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const session = await this.authService.completeGoogleRegistration(dto, this.deviceLabel(req));
    return this.sendSession(req, res, session);
  }

  // Explicit account linking only: called when /auth/google returns
  // code=GOOGLE_LINK_REQUIRED for an existing email/password account.
  // We require the account password to prove ownership before linking.
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('google/link')
  async googleLink(@Body() dto: GoogleLinkDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const identity = await this.googleAuthService.verifyIdToken(dto.idToken);
    const session = await this.authService.linkGoogleToExistingAccount(identity, dto.password, this.deviceLabel(req), req.ip);
    return this.sendSession(req, res, session);
  }

  // Signed-in account management for Google. These are session-scoped by the
  // JWT guard, so they never need to trust an email or user id from the body.
  @UseGuards(JwtAuthGuard)
  @Get('google/status')
  googleStatus(@CurrentUser() user: { id: string }) {
    return this.authService.getGoogleLinkStatus(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('google/connect')
  async googleConnect(
    @CurrentUser() user: { id: string },
    @Body() dto: GoogleConnectDto,
  ) {
    const identity = await this.googleAuthService.verifyIdToken(dto.idToken);
    return this.authService.connectGoogleToAccount(user.id, identity);
  }

  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('google/disconnect')
  googleDisconnect(
    @CurrentUser() user: { id: string },
    @Body() dto: GoogleDisconnectDto,
  ) {
    return this.authService.disconnectGoogleFromAccount(user.id, dto.password);
  }

  // The CSRF cookie is deliberately readable by the web app (double-submit
  // pattern). Cross-origin deployments cannot read the API's cookie for the
  // web origin, so this endpoint returns the same value in the body too.
  @Get('csrf')
  csrf(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const existing = getCookie(req, CSRF_COOKIE);
    const token = existing ?? newCsrfToken();
    if (!existing) setCsrfCookie(res, token);
    res.setHeader('Cache-Control', 'no-store');
    return { csrfToken: token };
  }

  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @Post('refresh')
  async refresh(
    @Body() dto: RefreshTokenDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const refreshToken = dto?.refreshToken ?? getCookie(req, REFRESH_COOKIE);
    if (!refreshToken) throw new UnauthorizedException('Missing refresh token');
    const session = await this.authService.refresh(refreshToken);
    return this.sendSession(req, res, session);
  }

  @UseGuards(JwtAuthGuard)
  @Post('logout')
  async logout(
    @CurrentUser() user: { id: string },
    @Body() dto: RefreshTokenDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const refreshToken = dto?.refreshToken ?? getCookie(req, REFRESH_COOKIE);
    try {
      if (refreshToken) await this.authService.logout(user.id, refreshToken);
    } finally {
      clearSessionCookies(res);
    }
    return { success: true };
  }

  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('password-reset/request')
  requestPasswordReset(@Body() dto: RequestPasswordResetDto) {
    return this.authService.requestPasswordReset(dto);
  }

  // The code is only six digits, so this per-IP limit is backed by a
  // per-account attempt cap in AuthService.resetPassword.
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('password-reset/confirm')
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto, dto.token, dto.newPassword);
  }

  private deviceLabel(req: Request): string {
    const ua = req.headers['user-agent'];
    if (typeof ua !== 'string') return 'a new device';
    const value = ua.toLowerCase();
    if (value.includes('android')) return 'Android';
    if (value.includes('iphone') || value.includes('ipad') || value.includes('ios')) return 'iOS';
    if (value.includes('mac os') || value.includes('macintosh')) return 'Mac';
    if (value.includes('windows')) return 'Windows';
    return 'a new device';
  }

  private sendSession(
    req: Request,
    res: Response,
    session: { accessToken: string; refreshToken: string },
  ) {
    const csrfToken = getCookie(req, CSRF_COOKIE) ?? newCsrfToken();
    setSessionCookies(res, session, csrfToken);
    res.setHeader('Cache-Control', 'no-store');
    // Tokens remain in the body for native/legacy clients. The web app
    // ignores them and relies on the HttpOnly cookies above.
    return { ...session, csrfToken };
  }
}
