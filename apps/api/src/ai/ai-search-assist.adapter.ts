import { Injectable, Logger } from '@nestjs/common';
import { AiGatewayService } from './ai.gateway.service';
import { buildSearchSystemPrompt, buildSearchUserPayload } from '../search-assist/search-assist.prompt';
import { SearchAssistInput, SearchAssistOutput, SearchAssistProvider } from '../search-assist/search-assist.interface';
import { MockSearchAssistProvider } from '../search-assist/providers/mock-search-assist.provider';
import { gatewayJson } from './providers/gateway-json.provider';

@Injectable()
export class AiGatewaySearchAssistProvider implements SearchAssistProvider {
  private readonly logger = new Logger(AiGatewaySearchAssistProvider.name);
  private readonly offline = new MockSearchAssistProvider();

  constructor(private gateway: AiGatewayService) {}

  async parse(input: SearchAssistInput): Promise<SearchAssistOutput> {
    try {
      return await gatewayJson<SearchAssistOutput>(this.gateway, {
        task: 'search_parse', feature: 'search_parse',
        system: buildSearchSystemPrompt(),
        user: buildSearchUserPayload(input),
        temperature: 0.1,
        maxTokens: 700,
        timeoutMs: 3_500,
        totalTimeoutMs: 5_000,
      });
    } catch (err) {
      // Search must keep working without AI: read the plain keywords instead.
      this.logger.warn(`AI search unavailable, using keyword matching: ${(err as Error).message}`);
      return this.offline.parse(input);
    }
  }
}
