import { Controller, Get, Header } from '@nestjs/common';
import { LAUNCH_REGIONS } from './launch-regions';
import { PUBLIC_CATALOGUE_CACHE } from './utils/cache-control';
import { featureFlags } from './feature-flags';

@Controller('launch-regions')
export class LaunchRegionsController {
  @Header('Cache-Control', PUBLIC_CATALOGUE_CACHE)
  @Get()
  list() {
    return { items: LAUNCH_REGIONS, flags: featureFlags() };
  }
}
