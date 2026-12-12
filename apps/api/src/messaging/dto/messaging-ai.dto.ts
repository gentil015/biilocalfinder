import { IsBoolean, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { SUPPORTED_LOCALES, Locale } from '../../common/locales';

export const MESSAGING_ASSIST_MODES = ['suggest-reply', 'summary', 'clarify'] as const;
export type MessagingAssistMode = (typeof MESSAGING_ASSIST_MODES)[number];

export class TranslateMessageDto {
  // Same explicit opt-in as every other AI endpoint: message text only goes
  // to a third-party model after the sender confirms it.
  @IsBoolean()
  consentToProcess!: boolean;

  @IsIn(SUPPORTED_LOCALES)
  targetLanguage!: Locale;

  @IsOptional()
  @IsIn(SUPPORTED_LOCALES)
  sourceLanguage?: Locale;
}

export class MessagingAssistDto {
  @IsBoolean()
  consentToProcess!: boolean;

  @IsIn(MESSAGING_ASSIST_MODES)
  mode!: MessagingAssistMode;

  @IsOptional()
  @IsIn(SUPPORTED_LOCALES)
  language?: Locale;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  tone?: string;
}
