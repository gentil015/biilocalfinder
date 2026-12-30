import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { RequireWorkspacePermission } from '../common/workspace/require-workspace-permission.decorator';
import { WorkspaceScoped } from '../common/workspace/workspace-scoped.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { BookingsService } from './bookings.service';
import { UpdateBookingStatusDto } from './dto/update-booking-status.dto';
import { OnTheWayDto } from './dto/on-the-way.dto';
import { RescheduleBookingDto } from './dto/reschedule-booking.dto';

// NOTE: intentionally no POST /bookings/:id/payment or similar endpoint —
// the platform never processes client-to-provider service payments (spec
// §16). Booking.paymentArrangementNote is surfaced to the frontend instead.

@ApiTags('bookings')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@WorkspaceScoped()
@Controller('bookings')
export class BookingsController {
  constructor(private bookingsService: BookingsService) {}

  @Roles('CLIENT', 'PROVIDER')
  @Get('mine')
  findMineAsClient(@CurrentUser() user: { id: string }) {
    return this.bookingsService.findMine(user.id, 'CLIENT');
  }

  @RequireWorkspacePermission('bookings.view')
  @Get('provider/mine')
  findMineAsProvider(@CurrentUser() user: { id: string }) {
    return this.bookingsService.findMine(user.id, 'PROVIDER');
  }

  @Roles('CLIENT', 'PROVIDER')
  @Get(':id')
  findOne(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.bookingsService.findOne(id, user.id);
  }

  @Roles('CLIENT', 'PROVIDER')
  @Patch(':id/status')
  updateStatus(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
    @Body() dto: UpdateBookingStatusDto,
  ) {
    return this.bookingsService.updateStatus(id, user.id, dto);
  }

  // A team member may have a client account, so the service checks the side.
  @Roles('CLIENT', 'PROVIDER')
  @Post(':id/on-the-way')
  onTheWay(@CurrentUser() user: { id: string }, @Param('id') id: string, @Body() dto: OnTheWayDto) {
    return this.bookingsService.onTheWay(id, user.id, dto.minutes);
  }

  // A team member may have a client account, so the service checks the side.
  @Roles('CLIENT', 'PROVIDER')
  @Post(':id/arrived')
  arrived(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.bookingsService.arrived(id, user.id);
  }

  @Roles('CLIENT', 'PROVIDER')
  @Patch(':id/reschedule')
  reschedule(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
    @Body() dto: RescheduleBookingDto,
  ) {
    return this.bookingsService.reschedule(id, user.id, dto);
  }
}
