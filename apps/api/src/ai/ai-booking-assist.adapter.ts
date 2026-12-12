import { Injectable } from '@nestjs/common';
import { AiGatewayService } from './ai.gateway.service';
import { BookingAssistInput, BookingAssistOutput, BookingAssistProvider } from '../booking-assist/booking-assist.interface';
import { gatewayJson } from './providers/gateway-json.provider';

const SYSTEM = `You are a booking assistant on BII Localfinder, a local-services marketplace in Rwanda.
A client describes the service they need in plain language, in English, Kinyarwanda, or French,
and you turn that into fields for a service-request form. Respond with ONLY a single JSON object,
no prose and no markdown fences, with exactly these keys:
{"language":"en"|"rw"|"fr","serviceKey":string,"title":string,"description":string,"preferredDate":"YYYY-MM-DD","preferredTime":"HH:MM","budgetMin":number,"budgetMax":number,"additionalNotes":string,"values":{"<field slug>":value},"questions":string[],"reply":string}
Rules:
- Detect language among English/Kinyarwanda/French. Set language and write reply/questions in that language.
- Extract ONLY what the client actually said. Never invent details, dates, times, budgets, prices, or provider availability. Omit unknown keys.
- serviceKey must be copied exactly from provided services list, only if clearly matched. If locked, never suggest another.
- title <= 90 chars. description faithful rewrite <= 2000 chars.
- preferredDate/preferredTime only when stated (use today). Budgets are RWF only if stated.
- values only for provided field slugs and only when service known. SELECT one option, MULTI_SELECT array, BOOLEAN true/false. Never fabricate NUMBER/PRICE.
- Do NOT ask which service/title/description is missing; system asks those. Use questions (max 3) only for missing useful details.
- reply: 1-3 short sentences.`;

@Injectable()
export class AiGatewayBookingAssistProvider implements BookingAssistProvider {
  constructor(private gateway: AiGatewayService) {}
  async suggest(input: BookingAssistInput): Promise<BookingAssistOutput> {
    const payload = JSON.stringify({
      language: input.language,
      today: new Date().toISOString().slice(0, 10),
      serviceLocked: input.serviceLocked ?? null,
      services: input.services,
      fields: input.attributes,
      message: input.messages[input.messages.length - 1]?.text ?? '',
    });
    return gatewayJson<BookingAssistOutput>(this.gateway, {
      task: 'booking_assist', feature: 'booking_assist', system: SYSTEM,
      user: payload, temperature: 0.2, maxTokens: 900,
    });
  }
}
