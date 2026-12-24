import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { WorkspaceMembership } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { WorkspaceMembershipGuard } from '../common/guards/workspace-membership.guard';
import { WorkspaceRoles } from '../common/decorators/workspace-roles.decorator';
import { WorkspaceScoped } from '../common/workspace/workspace-scoped.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AgencyService } from './agency.service';
import { BusinessToolsService } from './business-tools.service';
import { DocumentsService } from './documents.service';
import { PlanningService } from './planning.service';
import {
  AnswerDto, BranchDto, CustomerNoteDto, ManagedProviderDto, PassJobDto, PlanBookingDto, ProviderPaidDto, SavedOfferDto, SetMemberBranchDto,
} from './dto/business.dto';

type User = { id: string };

// Everything here is for owners and managers unless a route says otherwise.
// The guard re-reads membership and role from the database on every call.
@ApiTags('business tools')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, WorkspaceMembershipGuard)
@WorkspaceRoles('OWNER', 'MANAGER')
@Controller('workspaces/:workspaceId')
export class BusinessController {
  constructor(
    private tools: BusinessToolsService,
    private planning: PlanningService,
    private agency: AgencyService,
  ) {}

  @WorkspaceRoles('OWNER', 'MANAGER', 'MEMBER')
  @Get('rules')
  rules(@Param('workspaceId') workspaceId: string) {
    return this.tools.rules(workspaceId);
  }

  // Saved offers. A member may use them to answer a request, not change them.
  @WorkspaceRoles('OWNER', 'MANAGER', 'MEMBER')
  @Get('saved-offers')
  savedOffers(@Param('workspaceId') workspaceId: string) {
    return this.tools.savedOffers(workspaceId);
  }

  @Post('saved-offers')
  createOffer(@Param('workspaceId') workspaceId: string, @Body() dto: SavedOfferDto) {
    return this.tools.createOffer(workspaceId, dto);
  }

  @Patch('saved-offers/:id')
  updateOffer(@Param('workspaceId') workspaceId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: SavedOfferDto) {
    return this.tools.updateOffer(workspaceId, id, dto);
  }

  @Delete('saved-offers/:id')
  deleteOffer(@Param('workspaceId') workspaceId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.tools.deleteOffer(workspaceId, id);
  }

  @Get('branches')
  branches(@Param('workspaceId') workspaceId: string) {
    return this.tools.branches(workspaceId);
  }

  @Post('branches')
  createBranch(@Param('workspaceId') workspaceId: string, @Body() dto: BranchDto, @CurrentUser() user: User) {
    return this.tools.createBranch(workspaceId, dto, user.id);
  }

  @Patch('branches/:id')
  updateBranch(@Param('workspaceId') workspaceId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: BranchDto) {
    return this.tools.updateBranch(workspaceId, id, dto);
  }

  @Delete('branches/:id')
  deleteBranch(@Param('workspaceId') workspaceId: string, @Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    return this.tools.deleteBranch(workspaceId, id, user.id);
  }

  @Patch('members/:membershipId/branch')
  setMemberBranch(@Param('workspaceId') workspaceId: string, @Param('membershipId') membershipId: string, @Body() dto: SetMemberBranchDto) {
    return this.tools.setMemberBranch(workspaceId, membershipId, dto.branchId);
  }

  @Get('customers')
  customers(@Param('workspaceId') workspaceId: string, @Query('search') search?: string, @Query('page') page?: string) {
    return this.tools.customers(workspaceId, search, Number(page) || 1);
  }

  @Get('customers/:clientId')
  customer(@Param('workspaceId') workspaceId: string, @Param('clientId', ParseUUIDPipe) clientId: string) {
    return this.tools.customer(workspaceId, clientId);
  }

  @Post('customers/:clientId/notes')
  addNote(@Param('workspaceId') workspaceId: string, @Param('clientId', ParseUUIDPipe) clientId: string, @Body() dto: CustomerNoteDto, @CurrentUser() user: User) {
    return this.tools.addNote(workspaceId, clientId, dto, user.id);
  }

  @Delete('customer-notes/:id')
  deleteNote(@Param('workspaceId') workspaceId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.tools.deleteNote(workspaceId, id);
  }

  // A member sees only the jobs given to them.
  @WorkspaceRoles('OWNER', 'MANAGER', 'MEMBER')
  @Get('calendar')
  calendar(
    @Param('workspaceId') workspaceId: string,
    @Query('from') from: string,
    @Query('to') to: string,
    @Req() request: { workspaceMembership: WorkspaceMembership },
  ) {
    return this.planning.calendar(workspaceId, request.workspaceMembership, from, to);
  }

  @Patch('bookings/:bookingId/plan')
  planBooking(@Param('workspaceId') workspaceId: string, @Param('bookingId', ParseUUIDPipe) bookingId: string, @Body() dto: PlanBookingDto, @CurrentUser() user: User) {
    return this.tools.planBooking(workspaceId, bookingId, dto, user.id);
  }

  @Get('report')
  report(@Param('workspaceId') workspaceId: string, @Query('month') month = '') {
    return this.planning.report(workspaceId, month);
  }

  @Get('report.csv')
  async reportCsv(@Param('workspaceId') workspaceId: string, @Query('month') month: string, @Res() response: Response) {
    const csv = await this.planning.reportCsv(workspaceId, month ?? '');
    send(response, 'text/csv; charset=utf-8', `report-${month}.csv`, csv);
  }

  // --- Agency ---

  @Get('managed-providers')
  managedProviders(@Param('workspaceId') workspaceId: string) {
    return this.agency.managedProviders(workspaceId);
  }

  // Each call can send an email to someone outside, so it is rate limited.
  @Throttle({ default: { limit: 20, ttl: 60 * 60 * 1000 } })
  @Post('managed-providers')
  invite(@Param('workspaceId') workspaceId: string, @Body() dto: ManagedProviderDto, @CurrentUser() user: User) {
    return this.agency.invite(workspaceId, dto, user.id);
  }

  @Delete('managed-providers/:id')
  removeManaged(@Param('workspaceId') workspaceId: string, @Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    return this.agency.removeManaged(workspaceId, id, user.id);
  }

  @Get('bookings/:bookingId/passed')
  passed(@Param('workspaceId') workspaceId: string, @Param('bookingId', ParseUUIDPipe) bookingId: string) {
    return this.agency.passed(workspaceId, bookingId);
  }

  @Post('bookings/:bookingId/passed')
  passJob(@Param('workspaceId') workspaceId: string, @Param('bookingId', ParseUUIDPipe) bookingId: string, @Body() dto: PassJobDto, @CurrentUser() user: User) {
    return this.agency.passJob(workspaceId, bookingId, dto, user.id);
  }

  @Delete('passed-jobs/:id')
  takeBack(@Param('workspaceId') workspaceId: string, @Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    return this.agency.takeBack(workspaceId, id, user.id);
  }

  @Patch('passed-jobs/:id/paid')
  setProviderPaid(@Param('workspaceId') workspaceId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ProviderPaidDto, @CurrentUser() user: User) {
    return this.agency.setProviderPaid(workspaceId, id, dto.paid, user.id);
  }

  // --- Provider who works for an agency ---

  @Get('agency-jobs')
  agencyJobs(@Param('workspaceId') workspaceId: string, @CurrentUser() user: User) {
    return this.agency.agencyJobs(workspaceId, user.id);
  }

  // Joining or leaving an agency binds the business, so only the owner decides.
  @WorkspaceRoles('OWNER')
  @Post('agency-invitations/:id/answer')
  answerInvitation(@Param('workspaceId') workspaceId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: AnswerDto, @CurrentUser() user: User) {
    return this.agency.answerInvitation(workspaceId, id, dto.accept, user.id);
  }

  @WorkspaceRoles('OWNER')
  @Post('agency/leave')
  leaveAgency(@Param('workspaceId') workspaceId: string, @CurrentUser() user: User) {
    return this.agency.leaveAgency(workspaceId, user.id);
  }

  @Post('agency-jobs/:id/answer')
  answerJob(@Param('workspaceId') workspaceId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: AnswerDto, @CurrentUser() user: User) {
    return this.agency.answerJob(workspaceId, id, dto, user.id);
  }

  @Post('agency-jobs/:id/finish')
  finishJob(@Param('workspaceId') workspaceId: string, @Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    return this.agency.finishJob(workspaceId, id, user.id);
  }
}

/** PDFs, open to both sides of the offer or booking. */
@ApiTags('documents')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@WorkspaceScoped()
@Controller()
export class DocumentsController {
  constructor(private documents: DocumentsService) {}

  @Get('quotes/:id/pdf')
  async quote(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User, @Res() response: Response) {
    const { fileName, content } = await this.documents.quotePdf(id, user.id);
    send(response, 'application/pdf', fileName, content);
  }

  @Get('bookings/:id/pdf')
  async booking(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User, @Res() response: Response) {
    const { fileName, content } = await this.documents.bookingPdf(id, user.id);
    send(response, 'application/pdf', fileName, content);
  }
}

function send(response: Response, type: string, fileName: string, content: Buffer | string) {
  response.set({
    'Content-Type': type,
    'Content-Disposition': `attachment; filename="${fileName}"`,
    // Names, prices and notes: never kept by a shared cache.
    'Cache-Control': 'private, no-store',
  });
  response.send(content);
}
