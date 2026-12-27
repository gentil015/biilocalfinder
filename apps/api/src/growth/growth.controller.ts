import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { AdvertResultsService } from './advert-results.service';
import { FindSomeoneDto, UpdateFindSomeoneDto } from './dto/find-someone.dto';
import { FindSomeoneService } from './find-someone.service';

/** Open to visitors without an account, so it is limited. */
@ApiTags('growth')
@Controller('find-someone')
export class FindSomeoneController {
  constructor(private people: FindSomeoneService) {}

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @UseGuards(OptionalJwtAuthGuard)
  @Post()
  ask(@CurrentUser() user: { id: string } | null, @Body() dto: FindSomeoneDto) {
    return this.people.ask(dto, user?.id);
  }
}

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
@Controller('admin')
export class AdminGrowthController {
  constructor(private people: FindSomeoneService, private adverts: AdvertResultsService) {}

  @Get('advert-results')
  results(@Query('days') days?: string) {
    return this.adverts.results(Math.min(90, Math.max(1, Number(days) || 30)));
  }

  @Get('find-someone')
  list(@Query('done') done?: string) {
    return this.people.list(done === '1');
  }

  @Patch('find-someone/:id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateFindSomeoneDto) {
    return this.people.update(id, dto);
  }

  @Delete('find-someone/:id')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.people.remove(id);
  }
}
