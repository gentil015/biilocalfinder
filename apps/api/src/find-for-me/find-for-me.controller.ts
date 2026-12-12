import { Body, Controller, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiTags } from '@nestjs/swagger';
import { FindForMeService } from './find-for-me.service';
import { FindForMeDto } from './dto/find-for-me.dto';

@ApiTags('find-for-me')
@Controller('find-for-me')
export class FindForMeController {
  constructor(private findForMe: FindForMeService) {}

  // Public by design, like GET /search/providers and /search-assist/parse:
  // a visitor can try the discovery flow before signing in. Every call fans
  // out to a paid AI request plus a marketplace search, so the per-IP throttle
  // is deliberately tighter than the app-wide default.
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  @Post('search')
  search(@Body() dto: FindForMeDto) {
    return this.findForMe.search(dto);
  }
}
