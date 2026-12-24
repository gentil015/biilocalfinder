import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AiConversationsService } from './ai-conversations.service';
import {
  AiMessageFeedbackDto,
  CreateAiConversationDto,
  ListAiConversationsDto,
  UpdateAiConversationDto,
} from './dto/ai-conversation.dto';

@ApiTags('ai conversations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('ai/conversations')
export class AiConversationsController {
  constructor(private readonly conversations: AiConversationsService) {}

  @Get()
  async list(@CurrentUser() user: { id: string }, @Query() query: ListAiConversationsDto) {
    return { conversations: await this.conversations.list(user.id, query) };
  }

  @Post()
  async create(@CurrentUser() user: { id: string }, @Body() dto: CreateAiConversationDto) {
    return { conversation: await this.conversations.create(user.id, dto) };
  }

  @Get(':id')
  get(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.conversations.get(user.id, id);
  }

  @Patch(':id')
  async update(@CurrentUser() user: { id: string }, @Param('id') id: string, @Body() dto: UpdateAiConversationDto) {
    return { conversation: await this.conversations.update(user.id, id, dto) };
  }

  @Delete()
  removeAll(@CurrentUser() user: { id: string }) {
    return this.conversations.removeAll(user.id);
  }

  @Delete(':id')
  remove(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.conversations.remove(user.id, id);
  }

  @Post(':id/messages/:messageId/feedback')
  feedback(
    @CurrentUser() user: { id: string },
    @Param('id') _conversationId: string,
    @Param('messageId') messageId: string,
    @Body() dto: AiMessageFeedbackDto,
  ) {
    return this.conversations.feedback(user.id, messageId, dto);
  }
}
