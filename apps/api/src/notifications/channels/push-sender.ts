import { Injectable, Logger } from '@nestjs/common';
import * as webpush from 'web-push';
import { emailWebBaseUrl } from '../../common/utils/email-web-url';

const DAY = 24 * 60 * 60;
const WEEK = 7 * DAY;

// Unlike email, Web Push has no vendor account to sign up for — it just
// needs a VAPID key pair (generate with `npx web-push generate-vapid-keys`,
// set VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY), so this
// is wired to a real implementation rather than a logging stand-in.
export interface PushSubscriptionTarget {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface PushMessage {
  title: string;
  body?: string;
  data?: Record<string, unknown>;
  /** The face or logo beside the text. */
  icon?: string;
  /** The big picture under the text. */
  image?: string;
  actions?: Array<{ id: string; label: string; href: string }>;
  /** A newer message with the same tag replaces the older one. */
  tag?: string;
  /** Unread messages, for the number on the app icon. */
  unread?: number;
  urgent?: boolean;
}

// Thrown for a subscription the push service says is gone (404/410) — the
// caller deletes the PushSubscription row rather than retrying it forever.
export class PushSubscriptionGoneError extends Error {}

export interface PushSender {
  send(target: PushSubscriptionTarget, message: PushMessage): Promise<void>;
  isConfigured(): boolean;
}

export const PUSH_SENDER = 'PUSH_SENDER';

@Injectable()
export class WebPushSender implements PushSender {
  private readonly logger = new Logger('PushSender');
  private configured = false;

  constructor() {
    const publicKey = process.env.VAPID_PUBLIC_KEY;
    const privateKey = process.env.VAPID_PRIVATE_KEY;
    const contact = process.env.VAPID_CONTACT_EMAIL;
    if (publicKey && privateKey) {
      // Browsers want to know who sends: our website, or an address if one is set.
      webpush.setVapidDetails(contact ? `mailto:${contact}` : emailWebBaseUrl(), publicKey, privateKey);
      this.configured = true;
    }
  }

  isConfigured(): boolean {
    return this.configured;
  }

  async send(target: PushSubscriptionTarget, message: PushMessage): Promise<void> {
    if (!this.configured) {
      this.logger.warn(`[dev only, no VAPID keys set] push to ${target.endpoint.slice(0, 40)}…: ${message.title}`);
      return;
    }
    try {
      await webpush.sendNotification(
        { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
        JSON.stringify(message),
        // An idea is useless days later; a job is not.
        { TTL: message.urgent ? WEEK : 2 * DAY, urgency: message.urgent ? 'high' : 'normal' },
      );
    } catch (err: any) {
      if (err?.statusCode === 404 || err?.statusCode === 410) {
        throw new PushSubscriptionGoneError('Push subscription is no longer valid');
      }
      throw err;
    }
  }
}
