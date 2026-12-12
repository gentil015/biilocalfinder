import { Injectable } from '@nestjs/common';
import { AiGatewayService } from './ai.gateway.service';
import { buildSearchSystemPrompt, buildSearchUserPayload } from '../search-assist/search-assist.prompt';
import { SearchAssistInput, SearchAssistOutput, SearchAssistProvider } from '../search-assist/search-assist.interface';
import { gatewayJson } from './providers/gateway-json.provider';

@Injectable()
export class AiGatewaySearchAssistProvider implements SearchAssistProvider {
  constructor(private gateway: AiGatewayService) {}
  async parse(input: SearchAssistInput): Promise<SearchAssistOutput> {
    return gatewayJson<SearchAssistOutput>(this.gateway, {
      task: 'search_parse', feature: 'search_parse',
      system: buildSearchSystemPrompt(),
      user: buildSearchUserPayload(input),
      temperature: 0.1,
      maxTokens: 700,
    });
  }
}
