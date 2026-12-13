import { Body, Controller, Headers, Post, Res, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiTags } from '@nestjs/swagger';
import { AssistantJwtAuthGuard } from '../auth/guards/assistant-jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { CustomerAssistService } from './customer-assist.service';
import { CustomerAssistDto } from './dto/customer-assist.dto';

// Public by design: "Ask BII Assistant" should help visitors who are still
// deciding to join, not just logged-in members. A valid session is optional
// and only unlocks the caller's own live data (their requests, quotes,
// bookings, offerings, availability) plus confirmed write actions. Guests
// still get the full public guide. Abuse is bounded by the per-IP throttle
// below, because every turn fans out to a paid AI call.
@ApiTags('customer-assist')
@Controller('customer-assist')
export class CustomerAssistController {
  constructor(private customerAssistService: CustomerAssistService) {}

  // Tighter than the app-wide 100/min default — this endpoint fans out to a
  // paid external AI call per turn, same reasoning as booking-assist.
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @UseGuards(AssistantJwtAuthGuard)
  @Post('chat')
  chat(
    @Body() dto: CustomerAssistDto,
    @CurrentUser() user?: { id: string; role: string },
    @Headers('x-workspace-id') workspaceId?: string,
  ) {
    return this.customerAssistService.chat(dto, user, workspaceId);
  }

  // Server-sent events: streams the visible reply while the structured answer
  // is still being generated. The final `done` event carries the same result
  // shape as `POST /customer-assist/chat`, so clients can fall back cleanly.
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @UseGuards(AssistantJwtAuthGuard)
  @Post('chat/stream')
  async chatStream(
    @Body() dto: CustomerAssistDto,
    @Res() res: any,
    @CurrentUser() user?: { id: string; role: string },
    @Headers('x-workspace-id') workspaceId?: string,
  ) {
    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    // Ask reverse proxies (nginx/Vercel) not to buffer the stream.
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const abort = new AbortController();
    const onClose = () => abort.abort();
    res.on('close', onClose);

    const send = (event: string, data: unknown) => {
      if (abort.signal.aborted || res.writableEnded) return;
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    try {
      const result = await this.customerAssistService.chatStream(
        dto,
        (text) => send('delta', { text }),
        user,
        workspaceId,
        abort.signal,
      );
      send('done', result);
    } catch (err) {
      send('error', { message: (err as Error)?.message || 'The assistant is temporarily unavailable.' });
    } finally {
      res.off?.('close', onClose);
      if (!res.writableEnded) res.end();
    }
  }
}
