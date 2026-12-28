import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { RequireWorkspacePermission } from '../common/workspace/require-workspace-permission.decorator';
import { DecidePastClientDto, InvitePastClientDto, PastClientWordsDto } from './dto/past-client.dto';
import { PastClientsService } from './past-clients.service';

@ApiTags('past-clients')
@Controller()
export class PastClientsController {
  constructor(private pastClients: PastClientsService) {}

  @Get('providers/:id/past-clients')
  shown(@Param('id', ParseUUIDPipe) id: string) {
    return this.pastClients.shown(id);
  }

  /** The person who got the link has no account, so these are open and limited. */
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('past-client/:token')
  open(@Param('token') token: string) {
    return this.pastClients.open(token);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('past-client/:token')
  write(@Param('token') token: string, @Body() dto: PastClientWordsDto) {
    return this.pastClients.write(token, dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequireWorkspacePermission('reviews.respond')
  @Get('provider/past-clients')
  mine(@CurrentUser() user: { id: string }) {
    return this.pastClients.mine(user.id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequireWorkspacePermission('reviews.respond')
  @Post('provider/past-clients')
  invite(@CurrentUser() user: { id: string }, @Body() dto: InvitePastClientDto) {
    return this.pastClients.invite(user.id, dto.name);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequireWorkspacePermission('reviews.respond')
  @Delete('provider/past-clients/:id')
  cancel(@CurrentUser() user: { id: string }, @Param('id', ParseUUIDPipe) id: string) {
    return this.pastClients.cancel(user.id, id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Get('admin/past-clients')
  adminList(@Query('decided') decided?: string) {
    return this.pastClients.adminList(decided === '1');
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Post('admin/past-clients/:id')
  decide(@CurrentUser() admin: { id: string }, @Param('id', ParseUUIDPipe) id: string, @Body() dto: DecidePastClientDto) {
    return this.pastClients.decide(admin.id, id, dto);
  }
}
