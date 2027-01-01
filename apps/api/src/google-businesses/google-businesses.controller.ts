import { Controller, Get, Header, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { GoogleBusinessesDto } from './google-businesses.dto';
import { GoogleBusinessesService } from './google-businesses.service';

@ApiTags('search')
@Controller('search/google-businesses')
export class GoogleBusinessesController {
  constructor(private businesses: GoogleBusinessesService) {}

  /** Google does not allow us to keep these, so no browser or CDN may either. */
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Header('Cache-Control', 'no-store')
  @Get()
  async find(@Query() dto: GoogleBusinessesDto) {
    return { items: await this.businesses.find(dto) };
  }
}
