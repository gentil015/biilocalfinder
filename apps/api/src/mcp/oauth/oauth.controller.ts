import { ArgumentsHost, Body, Catch, Controller, ExceptionFilter, Get, Header, HttpCode, Post, Query, Req, Res, UseFilters } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { emailWebBaseUrl } from '../../common/utils/email-web-url';
import { authorizationServer, protectedResource, WELL_KNOWN } from './oauth-metadata';
import { OAuthError, OAuthParams, OAuthService } from './oauth.service';

/** OAuth has its own shape for errors. Everything else goes to the usual filter. */
@Catch(OAuthError)
class OAuthErrorFilter implements ExceptionFilter {
  catch(error: OAuthError, host: ArgumentsHost) {
    host.switchToHttp().getResponse<Response>().status(error.getStatus()).json({ error: error.error, error_description: error.description });
  }
}

// Claude does this for all its users from a few addresses.
const MANY = { default: { limit: 600, ttl: 60_000 } };

/** Sign-in for AI assistants. See docs/ai/MCP.md. */
@ApiExcludeController()
@Controller('oauth')
@UseFilters(OAuthErrorFilter)
export class OAuthController {
  constructor(private oauth: OAuthService) {}

  /** The customer's browser arrives here. The website logs them in and asks. */
  @Get('authorize')
  authorize(@Req() req: Request, @Res() res: Response) {
    const at = req.originalUrl.indexOf('?');
    res.setHeader('Cache-Control', 'no-store');
    res.redirect(302, `${emailWebBaseUrl()}/connect-ai${at < 0 ? '' : req.originalUrl.slice(at)}`);
  }

  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  @Post('register')
  @Header('Cache-Control', 'no-store')
  register(@Body() body: OAuthParams) {
    return this.oauth.register(body);
  }

  @Throttle(MANY)
  @Post('token')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  token(@Body() body: OAuthParams) {
    return this.oauth.token(body);
  }

  @Throttle(MANY)
  @Post('revoke')
  @HttpCode(200)
  async revoke(@Body() body: OAuthParams) {
    await this.oauth.revoke(body);
    return {};
  }
}

@ApiExcludeController()
@Controller()
export class WellKnownController {
  @Throttle(MANY)
  @Get(WELL_KNOWN.slice(0, 2))
  @Header('Cache-Control', 'public, max-age=300')
  resource() {
    return protectedResource();
  }

  @Throttle(MANY)
  @Get(WELL_KNOWN[2])
  @Header('Cache-Control', 'public, max-age=300')
  server() {
    return authorizationServer();
  }
}
