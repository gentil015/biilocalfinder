import { Controller, Delete, Get, Param, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { McpUsageService } from '../mcp-usage.service';
import { OAuthService } from './oauth.service';

@Controller('admin/assistants')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
export class AdminAssistantsController {
  constructor(
    private usage: McpUsageService,
    private oauth: OAuthService,
  ) {}

  @Get()
  overview() {
    return this.usage.overview();
  }

  @Delete(':id')
  end(@CurrentUser() admin: { id: string }, @Param('id') id: string) {
    return this.oauth.disconnectByAdmin(admin.id, id);
  }
}
