/** People sign in with an email or a phone number, in one field. */
export type AccountContact = { phone: string } | { email: string };

export function accountContact(value: string): AccountContact {
  const text = value.trim();
  return /^\+?[\d\s().-]{7,}$/.test(text) ? { phone: text } : { email: text.toLowerCase() };
}
