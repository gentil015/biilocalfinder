import { Global, Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AiGatewayService } from './ai.gateway.service';
import { AiSettingsService } from './ai.settings.service';
import { AdminAiController } from './admin-ai.controller';
import { AiKnowledgeController } from './ai-knowledge.controller';
import { AiToolsController } from './ai-tools.controller';
import { AiToolsService } from './ai-tools.service';
import { AiConversationsController } from './conversations/ai-conversations.controller';
import { AiConversationsService } from './conversations/ai-conversations.service';
import { AiSafetyService } from './safety/ai-safety.service';
import { AiLimitsService } from './limits/ai-limits.service';
import { AiToolRegistryService } from './tools/ai-tool-registry.service';
import { SearchModule } from '../search/search.module';
import { ServicesModule } from '../services/services.module';
import { ProvidersModule } from '../providers/providers.module';
import { AvailabilityModule } from '../availability/availability.module';
import { FindForMeModule } from '../find-for-me/find-for-me.module';

@Global()
@Module({
  imports: [
    PrismaModule,
    SearchModule,
    ServicesModule,
    ProvidersModule,
    AvailabilityModule,
    FindForMeModule,
  ],
  controllers: [
    AdminAiController,
    AiKnowledgeController,
    AiToolsController,
    AiConversationsController,
  ],
  providers: [
    AiGatewayService,
    AiSettingsService,
    AiToolsService,
    AiConversationsService,
    AiSafetyService,
    AiLimitsService,
    AiToolRegistryService,
  ],
  exports: [
    AiGatewayService,
    AiSettingsService,
    AiToolsService,
    AiConversationsService,
    AiSafetyService,
    AiLimitsService,
    AiToolRegistryService,
  ],
})
export class AiModule {}
