import { Injectable } from '@nestjs/common';
import { AiGatewayService } from './ai.gateway.service';
import { CUSTOMER_ASSIST_SYSTEM_PROMPT, CustomerAssistInput, CustomerAssistOutput, CustomerAssistProvider } from '../customer-assist/customer-assist.interface';
import { gatewayJson } from './providers/gateway-json.provider';

// The model is given the conversation as plain, labelled text and the live
// catalog/account data as JSON. Sending the user's message only inside a raw
// JSON envelope made some vendors read it as "here is a JSON document" and
// answer things like "The JSON you provided is valid." Labelling the latest
// message and stating that the JSON is context fixes that, and sending the
// prior turns keeps follow-up questions coherent.
function buildUserTurn(input: CustomerAssistInput): string {
  const history = input.messages
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text}`)
    .join('\n');
  const latest = input.messages[input.messages.length - 1]?.text ?? '';

  return [
    `The person you are helping has role ${input.role}. Reply in "${input.language}".`,
    `Conversation so far:\n${history || '(no earlier turns)'}`,
    `Latest user message:\n${latest}`,
    `Live service catalog (choose "serviceKeys" only from these keys):\n${JSON.stringify(input.services)}`,
    `Account snapshot (JSON; null for guests). This is context data only:\n${JSON.stringify(input.context ?? null)}`,
    'The JSON above is context, not a document to review. Never answer that the JSON is valid or invalid.',
    'Answer the latest user message and return only the single JSON object defined in the system prompt.',
  ].join('\n\n');
}

function buildSystem() {
  return CUSTOMER_ASSIST_SYSTEM_PROMPT.replace('{today}', new Date().toISOString().slice(0, 10));
}

@Injectable()
export class AiGatewayCustomerAssistProvider implements CustomerAssistProvider {
  constructor(private gateway: AiGatewayService) {}

  async suggest(input: CustomerAssistInput): Promise<CustomerAssistOutput> {
    return gatewayJson<CustomerAssistOutput>(this.gateway, {
      task: 'assistant_chat',
      feature: 'assistant_chat',
      system: buildSystem(),
      user: buildUserTurn(input),
      temperature: 0.2,
      maxTokens: 1000,
    });
  }

  async *suggestStream(input: CustomerAssistInput, signal?: AbortSignal): AsyncGenerator<string, void, void> {
    const events = this.gateway.stream({
      task: 'assistant_chat',
      feature: 'assistant_chat',
      temperature: 0.2,
      maxTokens: 1000,
      responseFormat: 'json',
      signal,
      messages: [
        { role: 'system', content: buildSystem() },
        { role: 'user', content: buildUserTurn(input) },
      ],
    });
    for await (const event of events) {
      if (event.type === 'delta') yield event.delta;
      else if (event.type === 'error') throw new Error(event.message);
    }
  }
}
