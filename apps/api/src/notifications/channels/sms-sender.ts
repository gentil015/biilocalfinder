import { Injectable, ServiceUnavailableException } from '@nestjs/common';

export interface SmsMessage {
  to: string;
  body: string;
}

export interface SmsSendResult {
  providerMessageId?: string;
}

export interface SmsSender {
  isConfigured(): boolean;
  send(message: SmsMessage): Promise<SmsSendResult>;
}

export const SMS_SENDER = 'SMS_SENDER';

export function isSmsConfigured(): boolean {
  return Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER);
}

export class TwilioSmsSender implements SmsSender {
  isConfigured(): boolean {
    return isSmsConfigured();
  }

  async send(message: SmsMessage): Promise<SmsSendResult> {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const token = process.env.TWILIO_AUTH_TOKEN;
    const from = process.env.TWILIO_FROM_NUMBER;
    if (!sid || !token || !from) {
      throw new ServiceUnavailableException('SMS is not configured');
    }

    const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ To: message.to, From: from, Body: message.body }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      throw new Error(`Twilio returned ${response.status}`);
    }
    const result = (await response.json()) as { sid?: string };
    return { providerMessageId: result.sid };
  }
}

@Injectable()
export class ConfiguredSmsSender implements SmsSender {
  private readonly twilio = new TwilioSmsSender();

  isConfigured(): boolean {
    return this.twilio.isConfigured();
  }

  async send(message: SmsMessage): Promise<SmsSendResult> {
    if (!this.isConfigured()) throw new ServiceUnavailableException('SMS is not configured');
    return this.twilio.send(message);
  }
}
