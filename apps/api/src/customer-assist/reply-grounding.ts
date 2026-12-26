import {
  CustomerAssistContext,
  CustomerAssistLanguage,
} from './customer-assist.interface';

/**
 * The model is instructed not to invent live facts, but instructions are not
 * enforcement. This is the deterministic backstop: any sentence that asserts
 * a live price, availability, review, credential or confirmation is either
 * matched against data actually loaded from the database, or replaced with a
 * language-appropriate "check the live page" answer.
 *
 * It deliberately targets only concrete claims. General product guidance
 * ("providers may be verified", "publish offerings with prices") is allowed.
 */
const VERIFY_LATER: Record<CustomerAssistLanguage, string> = {
  en: "I can't verify that live detail here — open the relevant page for current prices, availability and statuses.",
  rw: 'Sinshobora kwemeza iyo nkuru y’ubu hano — fungura urubuga rwakiriye kugira urebe ibiciro, iboneka n’imimerere y’ubu.',
  fr: "Je ne peux pas vérifier ce détail en direct ici — ouvrez la page concernée pour les prix, disponibilités et statuts actuels.",
  sw: 'Siwezi kuthibitisha taarifa hiyo ya sasa hapa — fungua ukurasa husika kwa bei, upatikanaji na hali za sasa.',
  es: 'No puedo verificar ese dato en tiempo real aquí — abre la página correspondiente para precios, disponibilidad y estados actuales.',
};

const HIGH_RISK_CLAIMS: RegExp[] = [
  // Availability asserted as a current fact, not a description of the feature.
  /\b(?:available|unavailable)\s+(?:now|today|tomorrow|right\s+now)\b/i,
  // Price or quote with an amount.
  /\b(?:price|priced|costs?|cost|quote|budget)\b[^.!?…]*\d/i,
  /(?:RWF|FRw|FRW|francs?|₣|\$)\s*\d|\d[\d,\s]*\s*(?:RWF|FRw|FRW|francs?|₣|\$)/i,
  // Credentials / badges.
  /\b(?:verified\s+(?:provider|business)|licensed|certified|credentials?)\b/i,
  // Review claims, with or without a number.
  /\b(?:\d+(?:\.\d+)?\s*(?:\/\s*5|stars?|étoiles|reviews?|avis)|(?:rating|reviews?|avis)\b[^.!?…]*\d)/i,
  // "Your booking is confirmed" / "the quote was sent" style assertions.
  /\b(?:your|the)\s+(?:booking|quote|request|payment)\b[^.!?…]*\b(?:confirmed|accepted|booked|sent|paid|refunded|completed)\b/i,
];

const STATUS_WORDS = /\b(?:OPEN|QUOTED|ACCEPTED|DECLINED|WITHDRAWN|EXPIRED|BOOKED|CONFIRMED|COMPLETED|CANCELLED|CANCELED|PENDING|ACTIVE|INACTIVE|AVAILABLE|UNAVAILABLE|BUSY|VERIFIED|UNVERIFIED|SUSPENDED|PUBLISHED|HIDDEN)\b/gi;

function normalize(value: string): string {
  return value.replace(/[\s,]/g, '').toLowerCase();
}

/** Flattens the DB-loaded account snapshot into values a claim can be checked against. */
export function trustedFactsFromContext(context?: CustomerAssistContext): string[] {
  const facts: string[] = [];
  const visit = (value: unknown) => {
    if (value == null) return;
    if (typeof value === 'string' || typeof value === 'number') {
      const text = String(value).trim();
      if (text) facts.push(text);
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) visit(item);
      return;
    }
    if (typeof value === 'object') {
      for (const item of Object.values(value as Record<string, unknown>)) visit(item);
    }
  };
  visit(context);
  return facts;
}

function claimIsGrounded(sentence: string, trusted: string[]): boolean {
  const amounts = sentence.match(/\d+(?:[,.]\d+)*/g)?.map(normalize) ?? [];
  if (amounts.length) {
    return amounts.every((amount) => trusted.some((fact) => normalize(fact).includes(amount)));
  }

  const statuses = sentence.match(STATUS_WORDS)?.map((word) => word.toUpperCase()) ?? [];
  if (statuses.length) {
    const trustedStatuses = new Set(trusted.map((fact) => fact.toUpperCase()));
    return statuses.every((status) => trustedStatuses.has(status));
  }

  // A concrete claim with no value in the snapshot cannot be verified.
  return false;
}

function groundSentence(sentence: string, language: CustomerAssistLanguage, trusted: string[]): string {
  if (!HIGH_RISK_CLAIMS.some((pattern) => pattern.test(sentence))) return sentence;
  return claimIsGrounded(sentence, trusted) ? sentence : VERIFY_LATER[language];
}

/** Splits into sentences without losing punctuation or the final fragment. */
function sentences(reply: string): string[] {
  return reply.split(/(?<=[.!?…])\s+/).filter(Boolean);
}

export function groundReply(
  reply: string,
  language: CustomerAssistLanguage,
  trusted: string[],
): string {
  const trimmed = reply.trim();
  if (!trimmed) return trimmed;
  return sentences(trimmed).map((sentence) => groundSentence(sentence, language, trusted)).join(' ');
}

/**
 * Streams only sentences that have passed the same grounding check as the
 * final reply, so an ungrounded claim never flashes into the UI and is then
 * silently replaced when the validated result lands.
 */
export class GroundedReplyStream {
  private pending = '';
  private visible = 0;
  private sent = false;

  constructor(
    private readonly language: CustomerAssistLanguage,
    private readonly trusted: string[],
    private readonly onDelta: (text: string) => void,
    private readonly max = 1200,
  ) {}

  get hasEmitted(): boolean {
    return this.sent;
  }

  get hasReceived(): boolean {
    return !!this.pending || this.sent;
  }

  push(delta: string): void {
    if (!delta) return;
    this.pending += delta;
    this.drain(false);
  }

  finish(): void {
    this.drain(true);
  }

  private drain(final: boolean): void {
    while (this.pending.trim()) {
      const match = /^([\s\S]*?[.!?…])(?:\s+|$)/.exec(this.pending.trimStart());
      if (!match) {
        // Keep the fragment buffered until a sentence boundary arrives (or
        // finish() flushes the tail), so a half-sentence claim is never shown.
        if (final) {
          this.emit(this.pending.trim());
          this.pending = '';
        }
        return;
      }
      this.emit(match[1].trim());
      this.pending = this.pending.trimStart().slice(match[0].length);
    }
  }

  private emit(sentence: string): void {
    if (!sentence) return;
    const safe = groundSentence(sentence, this.language, this.trusted);
    const piece = this.sent ? ` ${safe}` : safe;
    const room = this.max - this.visible;
    if (room <= 0) return;
    const slice = piece.slice(0, room);
    this.visible += slice.length;
    this.sent = true;
    this.onDelta(slice);
  }
}
