import { Body, Controller, Delete, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { OAuthParams, OAuthService } from './oauth.service';

/** For the customer on our website: say yes or no, see what is connected, end it. */
@Controller('assistants')
@UseGuards(JwtAuthGuard)
export class AssistantsController {
  constructor(private oauth: OAuthService) {}

  @Get()
  list(@CurrentUser() user: { id: string }) {
    return this.oauth.listFor(user.id);
  }

  @Get('request')
  request(@Query() params: OAuthParams) {
    return this.oauth.describe(params);
  }

  @Post('approve')
  approve(@CurrentUser() user: { id: string }, @Body() params: OAuthParams) {
    return this.oauth.approve(user.id, params);
  }

  @Delete(':id')
  disconnect(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.oauth.disconnect(user.id, id);
  }
}
