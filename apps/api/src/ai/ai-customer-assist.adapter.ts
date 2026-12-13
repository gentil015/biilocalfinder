import { Injectable } from '@nestjs/common';
import { AiGatewayService } from './ai.gateway.service';
import { CUSTOMER_ASSIST_SYSTEM_PROMPT, CustomerAssistInput, CustomerAssistOutput, CustomerAssistProvider } from '../customer-assist/customer-assist.interface';
import { gatewayJson } from './providers/gateway-json.provider';
import {
  buildCategoryIndex,
  rankServiceCandidates,
} from '../common/utils/service-retrieval';

// The model is given the conversation as plain, labelled text and the live
// catalog/account data as compact line lists. Sending the user's message only
// inside a raw JSON envelope made some vendors read it as "here is a JSON
// document" and answer things like "The JSON you provided is valid."
// Labelling the latest message and stating that the data is context fixes
// that, and sending the prior turns keeps follow-up questions coherent.
//
// The catalog is NOT serialized in full: the marketplace has hundreds of
// services, and shipping all of them made the prompt ~25k input tokens and
// pushed time-to-first-token past 9s. We send the category index plus only
// the services that lexically match the latest message. A miss still leaves
// the model able to answer from the category index, `searchQuery`, or a
// free-text reply, so this never blocks the marketplace.
function buildUserTurn(input: CustomerAssistInput): string {
  const history = input.messages
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text}`)
    .join('\n');
  const latest = input.messages[input.messages.length - 1]?.text ?? '';

  const categories = buildCategoryIndex(input.services);
  const candidates = rankServiceCandidates(input.services, latest);

  const categoryLines =
    categories.map((c) => `${c.key}: ${c.name}`).join('\n') || '(none)';
  const serviceLines =
    candidates.map((s) => `${s.key}: ${s.name}`).join('\n') ||
    '(no service matched; use "categoryKeys", "searchQuery" or a direct answer)';

  return [
    `The person you are helping has role ${input.role}. Reply in "${input.language}".`,
    `Conversation so far:\n${history || '(no earlier turns)'}`,
    `Latest user message:\n${latest}`,
    `Service categories (categoryKey: name; use these for "categoryKeys"):\n${categoryLines}`,
    `Candidate services for this message (serviceKey: name; choose "serviceKeys" only from these):\n${serviceLines}`,
    `Account snapshot (JSON; null for guests). This is context data only:\n${JSON.stringify(input.context ?? null)}`,
    'The data above is context, not a document to review. Never answer that the JSON is valid or invalid.',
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
