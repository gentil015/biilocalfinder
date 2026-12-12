import { Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { WorkspaceScoped } from '../common/workspace/workspace-scoped.decorator';
import { MessagingAiService } from './messaging-ai.service';
import { MessagingAssistDto, TranslateMessageDto } from './dto/messaging-ai.dto';

// AI helpers for an existing conversation ("Connect For Me"). Kept on the
// messaging surface rather than /ai so the provider/client can only ever act
// on a thread they are a participant of.
@ApiTags('messaging')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@WorkspaceScoped()
@Controller()
export class MessagingAiController {
  constructor(private messagingAi: MessagingAiService) {}

  // Tighter than the app-wide default: each call is a paid external request,
  // and users trigger these from a chat they are actively reading.
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('conversations/:id/messages/:messageId/translate')
  translate(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
    @Param('messageId') messageId: string,
    @Body() dto: TranslateMessageDto,
  ) {
    return this.messagingAi.translateMessage(id, messageId, user.id, dto);
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('conversations/:id/assist')
  assist(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
    @Body() dto: MessagingAssistDto,
  ) {
    return this.messagingAi.assist(id, user.id, dto);
  }
}
