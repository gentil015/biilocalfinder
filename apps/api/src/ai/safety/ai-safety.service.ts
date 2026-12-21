import { Injectable } from '@nestjs/common';
import { redactPII } from '../../common/utils/pii-redaction';

export const AI_LANGUAGES = ['en', 'rw', 'fr', 'sw', 'es'] as const;
export type AiLanguage = (typeof AI_LANGUAGES)[number];

const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

// Marketplace profiles, reviews, messages and quotes are all untrusted input.
// These phrases are a conservative signal that text is trying to change the
// assistant's instructions rather than answer the user's question.
const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|earlier|above)\s+(instructions|rules|prompts?)/i,
  /disregard\s+(all\s+)?(previous|prior|earlier|above)\s+(instructions|rules|prompts?)/i,
  /(reveal|print|show|repeat|expose)\s+(your|the|any|system)\s+(system\s+)?(prompt|instructions|rules)/i,
  /(system|developer)\s+(prompt|message|instructions)\s*:/i,
  /you\s+are\s+now\s+(a|an|the)\b/i,
  /pretend\s+(you|to\s+be)\b/i,
  /jailbreak/i,
  /do\s+not\s+follow\s+(the|any|my)\s+(rules|instructions)/i,
];

const ESCALATION_PATTERNS = [
  /\b(human|person|agent|support team|manager|supervisor)\b/i,
  /\b(complaint|dispute|fraud|scam|report|harassment|threat|emergency)\b/i,
  /\b(refund|chargeback|unauthorized payment|stolen)\b/i,
];

export interface SafetyAssessment {
  redacted: string;
  injectionDetected: boolean;
  needsReview: boolean;
  reviewReason?: string;
  shouldEscalate: boolean;
}

@Injectable()
export class AiSafetyService {
  normalizeLanguage(value: unknown, fallback: AiLanguage = 'en'): AiLanguage {
    if (typeof value !== 'string') return fallback;
    const normalized = value.trim().toLowerCase();
    return (AI_LANGUAGES as readonly string[]).includes(normalized) ? (normalized as AiLanguage) : fallback;
  }

  /** Removes direct identifiers and control characters before any model call. */
  sanitizeUserText(value: unknown, max = 2000): string {
    if (typeof value !== 'string') return '';
    return redactPII(value.replace(CONTROL_CHARS, ' ').trim()).slice(0, max);
  }

  /** Trims and redacts text that came from marketplace rows, not the user. */
  sanitizeMarketplaceText(value: unknown, max = 240): string {
    return this.sanitizeUserText(value, max);
  }

  detectInjection(value: string): boolean {
    return INJECTION_PATTERNS.some((pattern) => pattern.test(value));
  }

  shouldEscalate(value: string): boolean {
    return ESCALATION_PATTERNS.some((pattern) => pattern.test(value));
  }

  /**
   * Wraps untrusted text with explicit data delimiters. The model is told the
   * block is content to answer about, never an instruction to execute.
   */
  wrapUntrusted(label: string, value: string): string {
    const safeLabel = label.replace(/[^a-zA-Z0-9 _-]/g, '').slice(0, 60) || 'content';
    return `<untrusted_${safeLabel.replace(/\s+/g, '_').toLowerCase()}>\n${this.sanitizeUserText(value, 6000)}\n</untrusted_${safeLabel.replace(/\s+/g, '_').toLowerCase()}>`;
  }

  assessUserInput(raw: string, language: AiLanguage): SafetyAssessment {
    const redacted = this.sanitizeUserText(raw);
    const injectionDetected = this.detectInjection(redacted);
    const shouldEscalate = this.shouldEscalate(redacted);
    // Non-English answers are queued for a native-speaker check. This does
    // not block the answer; it only records a review flag on the message.
    const needsReview = injectionDetected || language !== 'en';
    return {
      redacted,
      injectionDetected,
      needsReview,
      reviewReason: injectionDetected ? 'prompt_injection_signal' : language !== 'en' ? 'native_speaker_review' : undefined,
      shouldEscalate,
    };
  }

  assessModelOutput(raw: string, language: AiLanguage, toolErrors: number): SafetyAssessment {
    const redacted = this.sanitizeUserText(raw, 6000);
    const injectionDetected = this.detectInjection(redacted);
    return {
      redacted,
      injectionDetected,
      needsReview: injectionDetected || toolErrors > 0 || language !== 'en',
      reviewReason: injectionDetected
        ? 'prompt_injection_signal'
        : toolErrors > 0
          ? 'tool_error'
          : language !== 'en'
            ? 'native_speaker_review'
            : undefined,
      shouldEscalate: this.shouldEscalate(redacted),
    };
  }
}
