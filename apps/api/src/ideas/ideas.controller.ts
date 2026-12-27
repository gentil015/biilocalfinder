import { Controller, Delete, Get, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ListIdeasDto } from './dto/list-ideas.dto';
import { IdeasService } from './ideas.service';

/** Photos of finished work. Anyone may look; keeping one needs an account. */
@ApiTags('ideas')
@Controller('ideas')
export class IdeasController {
  constructor(private ideas: IdeasService) {}

  @UseGuards(OptionalJwtAuthGuard)
  @Get()
  list(@CurrentUser() user: { id: string } | null, @Query() query: ListIdeasDto) {
    return this.ideas.list(query, user?.id);
  }

  // Before ':id', so "saved" is never read as an id.
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('saved')
  saved(@CurrentUser() user: { id: string }) {
    return this.ideas.saved(user.id);
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Get(':id')
  one(@CurrentUser() user: { id: string } | null, @Param('id', ParseUUIDPipe) id: string) {
    return this.ideas.one(id, user?.id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post(':id/save')
  save(@CurrentUser() user: { id: string }, @Param('id', ParseUUIDPipe) id: string) {
    return this.ideas.save(user.id, id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Delete(':id/save')
  forget(@CurrentUser() user: { id: string }, @Param('id', ParseUUIDPipe) id: string) {
    return this.ideas.forget(user.id, id);
  }
}
