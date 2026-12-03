import { Body, Controller, Get, Headers, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { PaymentsService } from './payments.service';
import { InitializePaymentDto } from './dto/initialize-payment.dto';

@ApiTags('payments')
@Controller()
export class PaymentsController {
  constructor(private payments: PaymentsService) {}

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('payments/initialize')
  initialize(@CurrentUser() user: { id: string }, @Body() dto: InitializePaymentDto) {
    return this.payments.initialize(user.id, dto.planId);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('subscriptions/renew')
  renew(@CurrentUser() user: { id: string }) {
    return this.payments.renew(user.id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('payments/:id/status')
  status(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.payments.status(user.id, id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('payments/history')
  history(@CurrentUser() user: { id: string }) {
    return this.payments.history(user.id);
  }

  @Post('payments/webhooks/pesapal')
  webhook(@Headers() headers: Record<string, string>, @Body() payload: unknown) {
    return this.payments.webhook(payload, headers);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Get('admin/payments')
  adminPayments(@Param('providerId') providerId?: string) {
    return this.payments.listAdmin(providerId);
  }
}
