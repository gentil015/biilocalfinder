import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { MAX_VIDEO_UPLOAD_BYTES } from '../files/storage.interface';
import { MessagingService } from './messaging.service';
import { SendMessageDto } from './dto/send-message.dto';
import { StartConversationDto } from './dto/start-conversation.dto';
import { ListConversationsDto } from './dto/list-conversations.dto';
import { ListMessagesDto } from './dto/list-messages.dto';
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
    return this.messagingService.sendMessage(id, user.id, dto.body, dto.attachments);
  }

  @Patch('conversations/:id/read')
  markRead(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.messagingService.markRead(id, user.id);
  }
}
