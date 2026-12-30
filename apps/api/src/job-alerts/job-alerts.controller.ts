import { Body, Controller, ForbiddenException, Get, Header, Headers, HttpCode, Param, Post, Query, Req } from '@nestjs/common';
import { ApiExcludeController, ApiTags } from '@nestjs/swagger';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { Type } from 'class-transformer';
import { IsInt, IsOptional } from 'class-validator';
import { JobAlertsService } from './job-alerts.service';

export class AnswerJobDto {
  /** Left out: the provider does not want the job. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  price?: number;
}

/** For the link in the message. The secret word in the link is the only key. */
@ApiTags('job-alerts')
@Controller('job-alerts')
@Throttle({ default: { limit: 20, ttl: 60_000 } })
export class JobAlertsController {
  constructor(private alerts: JobAlertsService) {}

  @Get(':token')
  @Header('Cache-Control', 'no-store')
  open(@Param('token') token: string) {
    return this.alerts.open(token);
  }

  @Post(':token/accept')
  @HttpCode(200)
  accept(@Param('token') token: string, @Body() dto: AnswerJobDto) {
    return this.alerts.answer(token, dto.price ?? 0);
  }

  @Post(':token/decline')
  @HttpCode(200)
  decline(@Param('token') token: string) {
    return this.alerts.answer(token, null);
  }

  @Post(':token/stop')
  @HttpCode(200)
  stop(@Param('token') token: string) {
    return this.alerts.stop(token);
  }
}

/** Meta sends the answers from WhatsApp here. */
@ApiExcludeController()
@Controller('webhooks/whatsapp')
@SkipThrottle()
export class WhatsAppWebhookController {
  constructor(private alerts: JobAlertsService) {}

  /** Meta asks this one time, when the address is saved in its settings. */
  @Get()
  @Header('Content-Type', 'text/plain')
  confirm(@Query('hub.verify_token') token: unknown, @Query('hub.challenge') challenge: unknown) {
    if (!this.alerts.verifyToken(token)) throw new ForbiddenException();
    return String(challenge ?? '');
  }

  @Post()
  @HttpCode(200)
  async receive(@Req() req: { rawBody?: Buffer; body: unknown }, @Headers('x-hub-signature-256') signature: unknown) {
    if (!this.alerts.signedByMeta(req.rawBody, signature)) throw new ForbiddenException();
    await this.alerts.receive(req.body);
    return { ok: true };
  }
}
