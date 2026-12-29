import { Body, Controller, Delete, Get, Header, Param, ParseUUIDPipe, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { PUBLIC_CATALOGUE_CACHE } from '../common/utils/cache-control';
import { SavePriceDto } from './dto/price-guide.dto';
import { PriceGuideService } from './price-guide.service';

@ApiTags('price-guide')
@Controller('price-guide')
export class PriceGuideController {
  constructor(private prices: PriceGuideService) {}

  @Header('Cache-Control', PUBLIC_CATALOGUE_CACHE)
  @Get()
  published() {
    return this.prices.published();
  }
}

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
@Controller('admin/price-guide')
export class AdminPriceGuideController {
  constructor(private prices: PriceGuideService) {}

  @Get()
  list() {
    return this.prices.forAdmin();
  }

  @Put(':serviceId')
  save(@CurrentUser() admin: { id: string }, @Param('serviceId', ParseUUIDPipe) serviceId: string, @Body() dto: SavePriceDto) {
    return this.prices.save(serviceId, admin.id, dto);
  }

  @Delete(':serviceId')
  remove(@CurrentUser() admin: { id: string }, @Param('serviceId', ParseUUIDPipe) serviceId: string) {
    return this.prices.remove(serviceId, admin.id);
  }
}
