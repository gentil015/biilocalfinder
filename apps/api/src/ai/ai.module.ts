import { Global, Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AiGatewayService } from './ai.gateway.service';
import { AiSettingsService } from './ai.settings.service';
import { AdminAiController } from './admin-ai.controller';
import { AiKnowledgeController } from './ai-knowledge.controller';
import { AiToolsController } from './ai-tools.controller';
import { AiToolsService } from './ai-tools.service';

@Global()
@Module({
  imports: [PrismaModule],
  controllers: [AdminAiController, AiKnowledgeController, AiToolsController],
  providers: [AiGatewayService, AiSettingsService, AiToolsService],
  exports: [AiGatewayService, AiSettingsService, AiToolsService],
})
export class AiModule {}
