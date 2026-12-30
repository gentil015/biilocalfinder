import { Injectable, ServiceUnavailableException } from '@nestjs/common';

export interface WhatsAppMessage {
  to: string;
  body: string;
}

/**
 * A text that Meta approved before. Only this can start a chat: free text is
 * delivered only within 24 hours after the person wrote to us.
 */
export interface WhatsAppTemplate {
  to: string;
  name: string;
  language: string;
  /** Fills {{1}}, {{2}}, … in the text. */
  values: string[];
  /** What we get back for each button, in order. */
  buttons: string[];
}

export interface WhatsAppSendResult {
  providerMessageId?: string;
}

export interface WhatsAppSender {
  isConfigured(): boolean;
  send(message: WhatsAppMessage): Promise<WhatsAppSendResult>;
  sendTemplate(template: WhatsAppTemplate): Promise<WhatsAppSendResult>;
}

export const WHATSAPP_SENDER = 'WHATSAPP_SENDER';

export function isWhatsAppConfigured(): boolean {
  return Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
}

export class WhatsAppCloudSender implements WhatsAppSender {
  isConfigured(): boolean {
    return isWhatsAppConfigured();
  }

  send(message: WhatsAppMessage): Promise<WhatsAppSendResult> {
    return this.post({ to: message.to, type: 'text', text: { body: message.body, preview_url: false } });
  }

  sendTemplate({ to, name, language, values, buttons }: WhatsAppTemplate): Promise<WhatsAppSendResult> {
    return this.post({
      to,
      type: 'template',
      template: {
        name,
        language: { code: language },
        components: [
          { type: 'body', parameters: values.map((text) => ({ type: 'text', text })) },
          ...buttons.map((payload, index) => ({
            type: 'button',
            sub_type: 'quick_reply',
            index: String(index),
            parameters: [{ type: 'payload', payload }],
          })),
        ],
      },
    });
  }

  private async post(message: { to: string } & Record<string, unknown>): Promise<WhatsAppSendResult> {
    const token = process.env.WHATSAPP_ACCESS_TOKEN;
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const version = process.env.WHATSAPP_API_VERSION || 'v20.0';
    if (!token || !phoneNumberId) {
      throw new ServiceUnavailableException('WhatsApp is not configured');
    }

    const response = await fetch(
      `https://graph.facebook.com/${version}/${phoneNumberId}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          ...message,
          to: message.to.replace(/^\+/, ''),
        }),
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!response.ok) {
      throw new Error(`WhatsApp Cloud API returned ${response.status}`);
    }
    const result = (await response.json()) as { messages?: Array<{ id?: string }> };
    return { providerMessageId: result.messages?.[0]?.id };
  }
}

@Injectable()
export class ConfiguredWhatsAppSender implements WhatsAppSender {
  private readonly cloud = new WhatsAppCloudSender();

  isConfigured(): boolean {
    return this.cloud.isConfigured();
  }

  async send(message: WhatsAppMessage): Promise<WhatsAppSendResult> {
    if (!this.isConfigured()) throw new ServiceUnavailableException('WhatsApp is not configured');
    return this.cloud.send(message);
  }

  async sendTemplate(template: WhatsAppTemplate): Promise<WhatsAppSendResult> {
    if (!this.isConfigured()) throw new ServiceUnavailableException('WhatsApp is not configured');
    return this.cloud.sendTemplate(template);
  }
}
