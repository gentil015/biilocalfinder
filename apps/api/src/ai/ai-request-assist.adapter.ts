import { Injectable } from '@nestjs/common';
import { AiGatewayService } from './ai.gateway.service';
import { RequestAssistInput, RequestAssistProvider, RequestAssistSuggestion } from '../request-assist/assist-provider.interface';
import { gatewayJson } from './providers/gateway-json.provider';

const SYSTEM = `You help a client fill out a service request form on a local-services marketplace.
Respond with ONLY a single JSON object, no prose, no markdown fences:
{"title": string, "description": string, "values": { "<field slug>": <value> } }
- title is short (<= 80 chars).
- description rewrites the client's intent without inventing facts.
- Only include values you are reasonably confident about.
- Omit a field rather than guessing. Never fabricate NUMBER/PRICE.
- SELECT must be exactly one allowed option; MULTI_SELECT array of allowed options; BOOLEAN true/false.`;

@Injectable()
export class AiGatewayRequestAssistProvider implements RequestAssistProvider {
  constructor(private gateway: AiGatewayService) {}
  async suggest(input: RequestAssistInput): Promise<RequestAssistSuggestion> {
    // Image-based requests are not routed through the text-only gateway.
    // RequestAssistModule falls back to the direct Anthropic/mock provider when an image is present.
    return gatewayJson<RequestAssistSuggestion>(this.gateway, {
      task: 'request_assist', feature: 'request_assist', system: SYSTEM,
      user: JSON.stringify({ category: input.categoryName, service: input.serviceName, clientDescription: input.clientText ?? '', fields: input.attributes }),
      temperature: 0.2, maxTokens: 900,
    });
  }
}
