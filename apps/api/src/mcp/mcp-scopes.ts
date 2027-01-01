import type { AssistantScope } from './oauth/oauth-metadata';

/** Tools about one customer. All other tools show what every visitor can see. */
export const PRIVATE_TOOLS = new Map<string, AssistantScope>([
  ['get_customer_bookings', 'bookings:read'],
  ['get_booking_details', 'bookings:read'],
  ['get_booking_status', 'bookings:read'],
  ['get_provider_contact_information', 'bookings:read'],
  ['get_price_requests', 'bookings:read'],
  ['prepare_booking', 'bookings:write'],
  ['create_booking', 'bookings:write'],
  ['prepare_cancellation', 'bookings:write'],
  ['cancel_booking', 'bookings:write'],
]);

/** The rights a request needs; none when it is open to everyone. Older assistants send several calls at once. */
export function scopesNeeded(body: unknown): AssistantScope[] {
  const scopes = (Array.isArray(body) ? body : [body]).map((message) =>
    message?.method === 'tools/call' ? PRIVATE_TOOLS.get(message.params?.name) : undefined,
  );
  return [...new Set(scopes.filter((scope) => !!scope))] as AssistantScope[];
}
