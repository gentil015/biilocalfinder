import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { UpsertAiKnowledgeDto } from './dto/ai-knowledge.dto';

@ApiTags('admin-ai')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
@Controller('admin/ai/knowledge')
export class AiKnowledgeController {
  constructor(private prisma: PrismaService) {}

  @Get()
  async list() {
    return (this.prisma as any).aiKnowledgeEntry.findMany({ orderBy: { updatedAt: 'desc' }, take: 200 }).catch(() => []);
  }

  @Post()
  async create(@CurrentUser() admin: { id: string }, @Body() body: UpsertAiKnowledgeDto) {
    return (this.prisma as any).aiKnowledgeEntry.create({
      data: { title: body.title, content: body.content, language: body.language || 'en', tags: body.tags || [], isActive: body.isActive ?? true, createdBy: admin.id, updatedBy: admin.id },
    });
  }

  @Patch(':id')
  async update(@CurrentUser() admin: { id: string }, @Param('id') id: string, @Body() body: Partial<UpsertAiKnowledgeDto>) {
    return (this.prisma as any).aiKnowledgeEntry.update({
      where: { id },
      data: { ...body, updatedBy: admin.id },
    });
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    await (this.prisma as any).aiKnowledgeEntry.delete({ where: { id } });
    return { success: true };
  }
}
