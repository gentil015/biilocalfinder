import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { AskPromiseDto, UpdatePromiseDto } from './dto/promise.dto';
import { PromiseService } from './promise.service';

@ApiTags('promise')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('bookings/:id/promise')
export class PromiseController {
  constructor(private promise: PromiseService) {}

  @Get()
  find(@CurrentUser() user: { id: string }, @Param('id', ParseUUIDPipe) id: string) {
    return this.promise.find(id, user.id);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post()
  ask(@CurrentUser() user: { id: string }, @Param('id', ParseUUIDPipe) id: string, @Body() dto: AskPromiseDto) {
    return this.promise.ask(id, user.id, dto);
  }
}

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
@Controller('admin/promises')
export class AdminPromiseController {
  constructor(private promise: PromiseService) {}

  @Get()
  list(@Query('done') done?: string) {
    return this.promise.list(done === '1');
  }

  @Patch(':id')
  update(@CurrentUser() admin: { id: string }, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdatePromiseDto) {
    return this.promise.update(id, admin.id, dto);
  }
}
