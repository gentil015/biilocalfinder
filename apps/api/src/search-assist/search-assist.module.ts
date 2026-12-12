import { Module } from '@nestjs/common';
import { ServicesModule } from '../services/services.module';
import { CategoriesModule } from '../categories/categories.module';
import { SearchAssistController } from './search-assist.controller';
import { SearchAssistService } from './search-assist.service';
import { MockSearchAssistProvider } from './providers/mock-search-assist.provider';
import { SEARCH_ASSIST_PROVIDER } from './search-assist.interface';
import { AiGatewayService } from '../ai/ai.gateway.service';
import { AiGatewaySearchAssistProvider } from '../ai/ai-search-assist.adapter';

@Module({
  imports: [ServicesModule, CategoriesModule],
  controllers: [SearchAssistController],
  providers: [
    SearchAssistService,
    {
      provide: SEARCH_ASSIST_PROVIDER,
      useFactory: (gateway: AiGatewayService) => {
        // Centralized gateway handles provider routing/fallback/usage logging.
        // Without configured keys, keep offline mock for local dev/tests.
        if (process.env.GROQ_API_KEY || process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY || process.env.ANTHROPIC_API_KEY) {
          return new AiGatewaySearchAssistProvider(gateway);
        }
        return new MockSearchAssistProvider();
      },
      inject: [AiGatewayService],
    },
  ],
  // Find For Me reuses this service instead of building a second natural-
  // language search parser.
  exports: [SearchAssistService],
})
export class SearchAssistModule {}
