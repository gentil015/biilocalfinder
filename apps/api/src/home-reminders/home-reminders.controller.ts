import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { CreateHomeReminderDto, UpdateHomeReminderDto } from './dto/home-reminder.dto';
import { HomeRemindersService } from './home-reminders.service';

@ApiTags('home-reminders')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('home-reminders')
export class HomeRemindersController {
  constructor(private reminders: HomeRemindersService) {}

  @Get()
  list(@CurrentUser() user: { id: string }) {
    return this.reminders.list(user.id);
  }

  @Post()
  create(@CurrentUser() user: { id: string }, @Body() dto: CreateHomeReminderDto) {
    return this.reminders.create(user.id, dto);
  }

  @Patch(':id')
  update(@CurrentUser() user: { id: string }, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateHomeReminderDto) {
    return this.reminders.update(user.id, id, dto.everyMonths);
  }

  @Delete(':id')
  remove(@CurrentUser() user: { id: string }, @Param('id', ParseUUIDPipe) id: string) {
    return this.reminders.remove(user.id, id);
  }
}
