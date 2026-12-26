// Last line of defence before text leaves the platform for a third-party AI
// provider. This is deliberately conservative: it removes direct identifiers
// (email, phone, URLs, long numeric IDs) but not names, because names are
// often needed to understand the request and cannot be detected reliably.
// The product also requires explicit consent and discloses the processing.
const EMAIL = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const URL = /\bhttps?:\/\/[^\s]+/gi;
const PHONE = /(?:\+?\d[\d\s().-]{7,}\d)/g;
const LONG_NUMBER = /\b\d{6,}\b/g;

export function redactPII(text: string): string {
  return text
    .replace(EMAIL, '[email]')
    .replace(URL, '[link]')
    .replace(PHONE, keepMoney('[phone]'))
    .replace(LONG_NUMBER, keepMoney('[number]'));
}

function keepMoney(label: string) {
  return (match: string, offset: number, whole: string) =>
    isMoney(match, whole.slice(Math.max(0, offset - 40), offset), whole.slice(offset + match.length)) ? match : label;
}

// The first number of a range ("100000 to 250000 RWF") counts as money too.
const MONEY_AFTER = /^\s*(?:(?:-|and|to|et|na|y|a|à)\s*\d[\d ,.]{0,13}\s*)?(?:rwf|frw|francs?|fr|amafaranga)\b/i;
const MONEY_BEFORE = /(?:\b(?:rwf|frw|budget|price|prix|igiciro|amafaranga|bajeti|bei|presupuesto|precio)\b)(?:\s+(?:is|of|ni|ya|est|es|de|about|around|max|up to))*\s*[:=]?\s*$/i;

// "250000 RWF" is a budget, not an identifier, and the AI needs it. Anything
// that starts like a phone number (0 or +) or is too long to be a price in
// this marketplace is still removed, whatever stands next to it.
function isMoney(match: string, before: string, after: string): boolean {
  if (/^[+0(]/.test(match.trim())) return false;
  const amounts = match.split(/\s*-\s*/);
  if (amounts.length > 2 || amounts.some((a) => a.replace(/\D/g, '').length > 9)) return false;
  return MONEY_AFTER.test(after) || MONEY_BEFORE.test(before);
}
