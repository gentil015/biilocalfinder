import { Body, Controller, HttpCode, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { WorkspaceScoped } from '../common/workspace/workspace-scoped.decorator';
import { AnswerHireDto, ConfirmHireDto } from './dto';
import { HireService } from './hire.service';

@ApiTags('messaging')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@WorkspaceScoped()
@Controller('conversations/:id/hire')
export class HireController {
  constructor(private hire: HireService) {}

  /** The client: did you hire this provider? */
  @Post()
  @HttpCode(200)
  answer(@CurrentUser() user: { id: string }, @Param('id', ParseUUIDPipe) id: string, @Body() dto: AnswerHireDto) {
    return this.hire.answer(id, user.id, dto);
  }

  /** The provider: did you do this job? */
  @Post('confirm')
  @HttpCode(200)
  confirm(@CurrentUser() user: { id: string }, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ConfirmHireDto) {
    return this.hire.confirm(id, user.id, dto.yes);
  }
}
