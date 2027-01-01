/** How often an open chat asks for news itself, in milliseconds. */
export const CHECK_EVERY_MS = 4_000;
/** The same while the live connection brings every message. */
export const LIVE_CHECK_MS = 20_000;

/**
 * Decides when an open chat must ask for news itself. The live connection can
 * be open and still miss a message, when the server copies cannot reach each
 * other. So we keep checking, and after one missed message we stop trusting it
 * for as long as this chat is open.
 *
 * The same file is in the website and the app.
 */
export class LiveCheck {
  private last = 0;
  private trusted = true;
  /** The connection was open since the check before. */
  private steady = false;
  private unheard = new Map<string, number>();

  /** A new connection: what was sent in between could not be heard. */
  connected() {
    this.steady = false;
  }

  /** The live connection brought this message. */
  heard(id: string) {
    this.unheard.delete(id);
  }

  started(now = Date.now()) {
    this.last = now;
  }

  /** `found` are messages of others that only the check brought. */
  finished(found: string[], live: boolean, now = Date.now()) {
    if (live && this.steady) found.forEach((id) => this.unheard.set(id, now));
    this.steady = live;
  }

  /** `busy`: something still has to be sent, or the last check failed. */
  due(live: boolean, busy: boolean, now = Date.now()) {
    // The live connection may bring it a moment after the check did.
    for (const at of this.unheard.values()) if (now - at >= CHECK_EVERY_MS) this.trusted = false;
    return !live || busy || !this.trusted || now - this.last >= LIVE_CHECK_MS;
  }
}
