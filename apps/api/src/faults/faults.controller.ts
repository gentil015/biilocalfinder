import { Body, Controller, Delete, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { ReportFaultDto } from './dto/fault.dto';
import { FaultsService } from './faults.service';

@ApiTags('faults')
@Controller()
export class FaultsController {
  constructor(private faults: FaultsService) {}

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('faults')
  report(@Body() dto: ReportFaultDto) {
    return this.faults.record(dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Get('admin/faults')
  list(@Query('fixed') fixed?: string) {
    return this.faults.list(fixed === '1');
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Put('admin/faults/:id/fixed')
  fixed(@Param('id') id: string) {
    return this.faults.setFixed(id, true);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Delete('admin/faults/:id/fixed')
  open(@Param('id') id: string) {
    return this.faults.setFixed(id, false);
  }
}
