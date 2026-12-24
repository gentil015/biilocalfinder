import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { WorkspaceScoped } from '../common/workspace/workspace-scoped.decorator';
import { PaymentsService } from './payments.service';
import { InitializePaymentDto } from './dto/initialize-payment.dto';

@ApiTags('payments')
@Controller()
export class PaymentsController {
  constructor(private payments: PaymentsService) {}

  @Get('payments/availability')
  availability() {
    return this.payments.availability();
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @WorkspaceScoped()
  @Post('payments/initialize')
  initialize(@CurrentUser() user: { id: string }, @Body() dto: InitializePaymentDto) {
    return this.payments.initialize(user.id, dto.planId);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @WorkspaceScoped()
  @Post('subscriptions/renew')
  renew(@CurrentUser() user: { id: string }) {
    return this.payments.renew(user.id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @WorkspaceScoped()
  @Get('payments/:id/status')
  status(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.payments.status(user.id, id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @WorkspaceScoped()
  @Get('payments/history')
  history(@CurrentUser() user: { id: string }) {
    return this.payments.history(user.id);
  }

  @Post('payments/webhooks/pesapal')
  webhook(@Body() payload: unknown) {
    return this.payments.webhook(payload);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Get('admin/payments')
  adminPayments(@Query('providerId') providerId?: string) {
    return this.payments.listAdmin(providerId);
  }
}
