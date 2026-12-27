import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AddItemDto, CreatePlanDto, PlanDetailsDto, UpdateItemDto } from './dto/plan.dto';
import { PlansService } from './plans.service';

type User = { id: string };
const Id = () => Param('id', ParseUUIDPipe);

/** A client's own event: what to arrange, and how far each thing is. */
@ApiTags('plans')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('plans')
export class PlansController {
  constructor(private plans: PlansService) {}

  @Get()
  list(@CurrentUser() user: User) {
    return this.plans.list(user.id);
  }

  @Post()
  create(@CurrentUser() user: User, @Body() dto: CreatePlanDto) {
    return this.plans.create(user.id, dto);
  }

  @Patch('items/:id')
  updateItem(@CurrentUser() user: User, @Id() id: string, @Body() dto: UpdateItemDto) {
    return this.plans.updateItem(user.id, id, dto);
  }

  @Delete('items/:id')
  removeItem(@CurrentUser() user: User, @Id() id: string) {
    return this.plans.removeItem(user.id, id);
  }

  @Get(':id')
  one(@CurrentUser() user: User, @Id() id: string) {
    return this.plans.one(user.id, id);
  }

  @Patch(':id')
  update(@CurrentUser() user: User, @Id() id: string, @Body() dto: PlanDetailsDto) {
    return this.plans.update(user.id, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: User, @Id() id: string) {
    return this.plans.remove(user.id, id);
  }

  @Post(':id/items')
  addItem(@CurrentUser() user: User, @Id() id: string, @Body() dto: AddItemDto) {
    return this.plans.addItem(user.id, id, dto);
  }
}
