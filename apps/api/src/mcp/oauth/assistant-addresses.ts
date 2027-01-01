/**
 * Where we send a customer back after they said yes. Anyone can register here
 * and call themselves "Claude", so we trust the address and not the name: an
 * address that is not on this list cannot be used to trick a customer.
 */
const KNOWN: { name: string; address: RegExp }[] = [
  { name: 'Claude', address: /^https:\/\/claude\.(?:ai|com)\/api\/mcp\/auth_callback$/ },
  { name: 'ChatGPT', address: /^https:\/\/chatgpt\.com\/(?:connector_platform_oauth_redirect|connector\/oauth\/[\w-]+)$/ },
];

/** A program on the customer's own computer, such as Claude Code. */
export const OWN_COMPUTER = 'own_computer';
const LOOPBACK = /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d{1,5})?(\/[\w\-./]*)?$/;

/** The name to show for an address, or null for one we do not send people to. */
export function assistantAt(address: unknown): string | null {
  if (typeof address !== 'string' || address.length > 300) return null;
  return KNOWN.find((known) => known.address.test(address))?.name ?? (LOOPBACK.test(address) ? OWN_COMPUTER : null);
}

/** Exactly as registered. A program on a computer gets another port each time (RFC 8252). */
export function isRegistered(address: string, registered: string[]): boolean {
  if (registered.includes(address)) return true;
  if (!LOOPBACK.test(address)) return false;
  const withoutPort = (value: string) => value.replace(/:\d{1,5}(?=\/|$)/, '');
  return registered.some((one) => LOOPBACK.test(one) && withoutPort(one) === withoutPort(address));
}
