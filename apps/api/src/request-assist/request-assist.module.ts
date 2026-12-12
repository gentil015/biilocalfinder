import { Module } from '@nestjs/common';
import { ServicesModule } from '../services/services.module';
import { CategoriesModule } from '../categories/categories.module';
import { FilesModule } from '../files/files.module';
import { RequestAssistController } from './request-assist.controller';
import { RequestAssistService } from './request-assist.service';
import { MockAssistProvider } from './providers/mock-assist.provider';
import { AnthropicAssistProvider } from './providers/anthropic-assist.provider';
import { REQUEST_ASSIST_PROVIDER, RequestAssistInput, RequestAssistProvider, RequestAssistSuggestion } from './assist-provider.interface';
import { AiGatewayService } from '../ai/ai.gateway.service';
import { AiGatewayRequestAssistProvider } from '../ai/ai-request-assist.adapter';

class RequestAssistHybridProvider implements RequestAssistProvider {
  constructor(private gatewayProvider: AiGatewayRequestAssistProvider | null, private anthropic: AnthropicAssistProvider | null, private mock: MockAssistProvider) {}
  async suggest(input: RequestAssistInput): Promise<RequestAssistSuggestion> {
    // Preserve existing image-assist behavior (Anthropic supports image input).
    if (input.imageBase64 && this.anthropic) return this.anthropic.suggest(input);
    if (this.gatewayProvider) return this.gatewayProvider.suggest(input);
    if (this.anthropic) return this.anthropic.suggest(input);
    return this.mock.suggest(input);
  }
}

@Module({
  imports: [ServicesModule, CategoriesModule, FilesModule],
  controllers: [RequestAssistController],
  providers: [
    RequestAssistService,
    {
      provide: REQUEST_ASSIST_PROVIDER,
      useFactory: (gateway: AiGatewayService) => {
        const hasGateway = !!(process.env.GROQ_API_KEY || process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY || process.env.ANTHROPIC_API_KEY);
        const gatewayProvider = hasGateway ? new AiGatewayRequestAssistProvider(gateway) : null;
        const anthropic = process.env.ANTHROPIC_API_KEY ? new AnthropicAssistProvider() : null;
        return new RequestAssistHybridProvider(gatewayProvider, anthropic, new MockAssistProvider());
      },
      inject: [AiGatewayService],
    },
  ],
})
export class RequestAssistModule {}
