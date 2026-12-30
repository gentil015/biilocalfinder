import { HttpException, HttpStatus, Injectable, Logger, ServiceUnavailableException, UnprocessableEntityException } from '@nestjs/common';
import { redactPII } from '../common/utils/pii-redaction';

/** The box on the website and in the app takes no more. */
const MAX_TEXT = 500;
/** The first request can wait for a sleeping server to start. */
const TIMEOUT_MS = 40_000;

/**
 * Kinyarwanda speech to text on our own small server (apps/speech). In a test
 * with real recordings it kept more service words than Google. It still hears
 * one in six wrong, so the text only ever fills a box that the person checks.
 */
@Injectable()
export class VoiceService {
  private readonly logger = new Logger(VoiceService.name);

  /** Without a speech server nobody sees the button. */
  isEnabled(): boolean {
    return Boolean(process.env.SPEECH_URL && process.env.SPEECH_TOKEN);
  }

  async toText(sound: Buffer, mime: string): Promise<string> {
    if (!this.isEnabled()) throw new ServiceUnavailableException('Speaking is not open yet. Type your words.');
    let response: Response;
    try {
      response = await fetch(new URL('/text', process.env.SPEECH_URL), {
        method: 'POST',
        headers: { Authorization: `Bearer ${process.env.SPEECH_TOKEN}`, 'Content-Type': mime },
        body: new Uint8Array(sound),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (err) {
      this.logger.error(`Speech server did not answer: ${(err as Error).message}`);
      throw this.busy();
    }
    if (response.status === 422) throw this.nothingHeard();
    if (!response.ok) {
      this.logger.error(`Speech server answered ${response.status}`);
      throw this.busy();
    }
    const body = (await response.json().catch(() => null)) as { text?: unknown } | null;
    const text = typeof body?.text === 'string' ? body.text.trim() : '';
    if (!text) throw this.nothingHeard();
    return redactPII(text).slice(0, MAX_TEXT);
  }

  private nothingHeard() {
    return new UnprocessableEntityException('We did not hear any words. Speak near the phone and try again.');
  }

  // 429, not 503: a server fault would replace these words with general ones.
  private busy() {
    return new HttpException('We cannot listen now. Try again in a minute, or type your words.', HttpStatus.TOO_MANY_REQUESTS);
  }
}
