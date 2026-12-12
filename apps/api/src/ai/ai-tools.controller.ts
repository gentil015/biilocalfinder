import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AiToolsService } from './ai-tools.service';
import { AiGatewayService } from './ai.gateway.service';

@ApiTags('ai')
@Controller('ai')
export class AiToolsController {
  constructor(private tools: AiToolsService, private gateway: AiGatewayService) {}

  @Get('status')
  status() {
    return { providers: this.gateway.listProviders() };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('PROVIDER', 'ADMIN')
  @Post('provider/description')
  description(@CurrentUser() user: { id: string }, @Body() body: any) {
    return this.tools.generateProviderDescription(user.id, body || {});
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('PROVIDER', 'ADMIN')
  @Post('provider/profile-tips')
  profileTips(@CurrentUser() user: { id: string }) {
    return this.tools.profileTips(user.id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('PROVIDER', 'ADMIN')
  @Post('provider/reply-draft')
  replyDraft(@CurrentUser() user: { id: string }, @Body() body: any) {
    return this.tools.draftReply(user.id, body || {});
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('PROVIDER', 'ADMIN')
  @Post('provider/quote-draft')
  quoteDraft(@CurrentUser() user: { id: string }, @Body() body: any) {
    return this.tools.draftQuote(user.id, body || {});
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('PROVIDER', 'ADMIN')
  @Get('provider/business-insights')
  businessInsights(@CurrentUser() user: { id: string }) {
    return this.tools.businessInsights(user.id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('translate')
  translate(@Body() body: any) {
    return this.tools.translate(body || {});
  }
}
