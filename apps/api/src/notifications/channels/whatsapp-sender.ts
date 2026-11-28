import { Injectable, ServiceUnavailableException } from '@nestjs/common';

export interface WhatsAppMessage {
  to: string;
  body: string;
}

export interface WhatsAppSendResult {
  providerMessageId?: string;
}

export interface WhatsAppSender {
  isConfigured(): boolean;
  send(message: WhatsAppMessage): Promise<WhatsAppSendResult>;
}

export const WHATSAPP_SENDER = 'WHATSAPP_SENDER';

export function isWhatsAppConfigured(): boolean {
  return Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
}

export class WhatsAppCloudSender implements WhatsAppSender {
  isConfigured(): boolean {
    return isWhatsAppConfigured();
  }

  async send(message: WhatsAppMessage): Promise<WhatsAppSendResult> {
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
          to: message.to.replace(/^\+/, ''),
          type: 'text',
          preview_url: false,
          text: { body: message.body },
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
}
