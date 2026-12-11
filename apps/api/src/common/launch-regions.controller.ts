import { Controller, Get } from '@nestjs/common';
import { LAUNCH_REGIONS } from './launch-regions';
import { featureFlags } from './feature-flags';

@Controller('launch-regions')
export class LaunchRegionsController {
  @Get()
  list() {
    return { items: LAUNCH_REGIONS, flags: featureFlags() };
  }
}
