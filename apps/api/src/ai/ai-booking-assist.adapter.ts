import { Injectable, Logger } from '@nestjs/common';
import { AiGatewayService } from './ai.gateway.service';
import { BookingAssistInput, BookingAssistOutput, BookingAssistProvider } from '../booking-assist/booking-assist.interface';
import { MockBookingAssistProvider } from '../booking-assist/providers/mock-booking-assist.provider';
import { gatewayJson } from './providers/gateway-json.provider';

const SYSTEM = `You are a booking assistant on BII Localfinder, a local-services marketplace in Rwanda.
A client describes the service they need in plain language, in English, Kinyarwanda, French, Swahili or Spanish,
and you turn that into fields for a service-request form. Respond with ONLY a single JSON object,
no prose and no markdown fences, with exactly these keys:
{"language":"en"|"rw"|"fr"|"sw"|"es","serviceKey":string,"title":string,"description":string,"preferredDate":"YYYY-MM-DD","preferredTime":"HH:MM","budgetMin":number,"budgetMax":number,"additionalNotes":string,"values":{"<field slug>":value},"questions":string[],"reply":string}
Rules:
- "conversation" holds the client's messages, oldest first. Use ALL of them together: later messages add to or correct earlier ones.
- Messages that only steer a search ("cheaper", "only verified ones", "closer", "show more") are not part of the job. Leave them out of title and description.
- Detect language among English/Kinyarwanda/French/Swahili/Spanish. Set language and write reply/questions in that language.
- Extract ONLY what the client actually said. Never invent details, dates, times, budgets, prices, or provider availability. Omit unknown keys.
- serviceKey must be copied exactly from provided services list, only if clearly matched. If locked, never suggest another.
- title <= 90 chars. description faithful rewrite <= 2000 chars.
- preferredDate/preferredTime only when stated. Work out words like "tomorrow", "Friday" or "this weekend" (= the coming Saturday) from today and todayWeekday. Omit a vague date like "next month". Budgets are RWF only if stated. One amount ("budget 250000") is budgetMax alone; use budgetMin only for "at least" or a range.
- values only for provided field slugs and only when service known. SELECT one option, MULTI_SELECT array, BOOLEAN true/false. Never fabricate NUMBER/PRICE.
- Do NOT ask which service/title/description is missing; system asks those. Use questions (max 3) only for missing useful details.
- reply: 1-3 short sentences.`;

@Injectable()
export class AiGatewayBookingAssistProvider implements BookingAssistProvider {
  private readonly logger = new Logger(AiGatewayBookingAssistProvider.name);
  private readonly offline = new MockBookingAssistProvider();

  constructor(private gateway: AiGatewayService) {}

  async suggest(input: BookingAssistInput): Promise<BookingAssistOutput> {
    // Clients say "today" in Rwandan time, not UTC.
    const now = new Date();
    const timeZone = 'Africa/Kigali';
    const payload = JSON.stringify({
      language: input.language,
      today: now.toLocaleDateString('en-CA', { timeZone }),
      todayWeekday: now.toLocaleDateString('en-US', { timeZone, weekday: 'long' }),
      serviceLocked: input.serviceLocked ?? null,
      services: input.services,
      fields: input.attributes,
      conversation: input.messages.map((m) => ({ role: m.role === 'user' ? 'client' : 'assistant', text: m.text })),
    });
    try {
      return await gatewayJson<BookingAssistOutput>(this.gateway, {
        task: 'booking_assist', feature: 'booking_assist', system: SYSTEM,
        user: payload, temperature: 0.2, maxTokens: 900,
        timeoutMs: 6_000, totalTimeoutMs: 8_000,
      });
    } catch (err) {
      // The client can still send a request without AI: keep their own words.
      this.logger.warn(`AI booking help unavailable, using plain matching: ${(err as Error).message}`);
      const text = input.messages.filter((m) => m.role === 'user').map((m) => m.text).join('. ');
      return this.offline.suggest({ ...input, messages: [{ role: 'user', text }] });
    }
  }
}
