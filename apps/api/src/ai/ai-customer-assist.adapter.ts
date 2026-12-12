import { Injectable } from '@nestjs/common';
import { AiGatewayService } from './ai.gateway.service';
import { CUSTOMER_ASSIST_SYSTEM_PROMPT, CustomerAssistInput, CustomerAssistOutput, CustomerAssistProvider } from '../customer-assist/customer-assist.interface';
import { gatewayJson } from './providers/gateway-json.provider';

@Injectable()
export class AiGatewayCustomerAssistProvider implements CustomerAssistProvider {
  constructor(private gateway: AiGatewayService) {}
  async suggest(input: CustomerAssistInput): Promise<CustomerAssistOutput> {
    const payload = JSON.stringify({
      language: input.language,
      role: input.role,
      services: input.services,
      context: input.context ?? null,
      message: input.messages[input.messages.length - 1]?.text ?? '',
    });
    return gatewayJson<CustomerAssistOutput>(this.gateway, {
      task: 'assistant_chat', feature: 'assistant_chat',
      system: CUSTOMER_ASSIST_SYSTEM_PROMPT.replace('{today}', new Date().toISOString().slice(0, 10)),
      user: payload, temperature: 0.2, maxTokens: 1000,
    });
  }
}
