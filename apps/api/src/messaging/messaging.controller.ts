import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { MAX_VIDEO_UPLOAD_BYTES } from '../files/storage.interface';
import { MessagingService } from './messaging.service';
import { EditMessageDto, ReactToMessageDto, SendMessageDto } from './dto/send-message.dto';
import { StartConversationDto } from './dto/start-conversation.dto';
import { ListConversationsDto } from './dto/list-conversations.dto';
import { ConversationUpdatesDto, ListMessagesDto } from './dto/list-messages.dto';
import { WorkspaceScoped } from '../common/workspace/workspace-scoped.decorator';

// REST fallback for message history and sending — the socket gateway is
// the low-latency path, but nothing here depends on a live connection.
@ApiTags('messaging')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@WorkspaceScoped()
@Controller()
export class MessagingController {
  constructor(private messagingService: MessagingService) {}

  // Direct enquiry: opens (or reuses) the client's thread with a provider
  // without posting a service request first.
  @Post('conversations')
  startConversation(@CurrentUser() user: { id: string }, @Body() dto: StartConversationDto) {
    return this.messagingService.startConversation(user.id, dto);
  }

  @Get('conversations/:id')
  getConversation(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.messagingService.getConversation(id, user.id);
  }

  @Get('conversations')
  listConversations(@CurrentUser() user: { id: string }, @Query() query: ListConversationsDto) {
    return this.messagingService.listConversations(user.id, query);
  }

  @Get('conversations/:id/messages')
  listMessages(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
    @Query() query: ListMessagesDto,
  ) {
    return this.messagingService.listMessages(id, user.id, query);
  }

  // Catch-up: everything that changed since the cursor. The apps call this every
  // few seconds while a chat is open, so nothing depends on the live connection.
  // Many phones share one address on a mobile network, hence the higher limit.
  @Throttle({ default: { limit: 600, ttl: 60_000 } })
  @Get('conversations/:id/updates')
  conversationUpdates(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
    @Query() query: ConversationUpdatesDto,
  ) {
    return this.messagingService.conversationUpdates(id, user.id, query.since);
  }

  @ApiConsumes('multipart/form-data')
  @Post('conversations/:id/attachments')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_VIDEO_UPLOAD_BYTES } }))
  uploadAttachment(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.messagingService.uploadAttachment(id, user.id, file);
  }

  @Post('conversations/:id/messages')
  sendMessage(@CurrentUser() user: { id: string }, @Param('id') id: string, @Body() dto: SendMessageDto) {
    return this.messagingService.sendMessage(id, user.id, dto.body, dto.attachments, {
      clientMessageId: dto.clientMessageId,
      replyToId: dto.replyToId,
      location: dto.location,
    });
  }

  @Patch('conversations/:id/messages/:messageId')
  editMessage(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
    @Param('messageId') messageId: string,
    @Body() dto: EditMessageDto,
  ) {
    return this.messagingService.editMessage(id, messageId, user.id, dto.body);
  }

  @Delete('conversations/:id/messages/:messageId')
  deleteMessage(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
    @Param('messageId') messageId: string,
  ) {
    return this.messagingService.deleteMessage(id, messageId, user.id);
  }

  @Put('conversations/:id/messages/:messageId/reaction')
  react(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
    @Param('messageId') messageId: string,
    @Body() dto: ReactToMessageDto,
  ) {
    return this.messagingService.react(id, messageId, user.id, dto.emoji);
  }

  @Patch('conversations/:id/read')
  markRead(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.messagingService.markRead(id, user.id);
  }
}
