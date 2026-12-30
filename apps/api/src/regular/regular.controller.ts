import { Body, Controller, Get, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { WorkspaceScoped } from '../common/workspace/workspace-scoped.decorator';
import { AnswerRegularDto, AskRegularDto } from './dto';
import { RegularService } from './regular.service';

@ApiTags('regular-bookings')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@WorkspaceScoped()
@Roles('CLIENT', 'PROVIDER')
@Controller('regular-bookings')
export class RegularController {
  constructor(private regular: RegularService) {}

  @Get()
  mine(@CurrentUser() user: { id: string }) {
    return this.regular.mine(user.id);
  }

  @Post()
  ask(@CurrentUser() user: { id: string }, @Body() dto: AskRegularDto) {
    return this.regular.ask(user.id, dto);
  }

  @Post(':id/answer')
  answer(@CurrentUser() user: { id: string }, @Param('id', ParseUUIDPipe) id: string, @Body() dto: AnswerRegularDto) {
    return this.regular.answer(user.id, id, dto.yes);
  }

  @Post(':id/stop')
  stop(@CurrentUser() user: { id: string }, @Param('id', ParseUUIDPipe) id: string) {
    return this.regular.stop(user.id, id);
  }
}
