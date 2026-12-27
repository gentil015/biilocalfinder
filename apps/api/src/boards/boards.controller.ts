import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { BoardsService } from './boards.service';
import { BoardNameDto } from './dto/board.dto';

type User = { id: string };
const Id = (name = 'id') => Param(name, ParseUUIDPipe);

@ApiTags('boards')
@Controller('boards')
export class BoardsController {
  constructor(private boards: BoardsService) {}

  /** Open: whoever got the link. */
  @Get('shared/:token')
  shared(@Param('token') token: string) {
    return this.boards.shared(token);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get()
  list(@CurrentUser() user: User, @Query('imageId', new ParseUUIDPipe({ optional: true })) imageId?: string) {
    return this.boards.list(user.id, imageId);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post()
  create(@CurrentUser() user: User, @Body() dto: BoardNameDto) {
    return this.boards.create(user.id, dto.name);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get(':id')
  one(@CurrentUser() user: User, @Id() id: string) {
    return this.boards.one(user.id, id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Patch(':id')
  rename(@CurrentUser() user: User, @Id() id: string, @Body() dto: BoardNameDto) {
    return this.boards.rename(user.id, id, dto.name);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  remove(@CurrentUser() user: User, @Id() id: string) {
    return this.boards.remove(user.id, id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post(':id/share')
  share(@CurrentUser() user: User, @Id() id: string) {
    return this.boards.share(user.id, id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Delete(':id/share')
  stopSharing(@CurrentUser() user: User, @Id() id: string) {
    return this.boards.stopSharing(user.id, id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post(':id/photos/:imageId')
  add(@CurrentUser() user: User, @Id() id: string, @Id('imageId') imageId: string) {
    return this.boards.add(user.id, id, imageId);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Delete(':id/photos/:imageId')
  take(@CurrentUser() user: User, @Id() id: string, @Id('imageId') imageId: string) {
    return this.boards.take(user.id, id, imageId);
  }
}
