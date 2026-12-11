import { BadRequestException } from '@nestjs/common';

const E164 = /^\+[1-9]\d{7,14}$/;

const DIAL_BY_COUNTRY: Record<string, string> = {
  RW: '+250', KE: '+254', UG: '+256', TZ: '+255', BI: '+257', CD: '+243',
  NG: '+234', GH: '+233', ZA: '+27', US: '+1', GB: '+44', CA: '+1', FR: '+33',
  DE: '+49', IN: '+91', AU: '+61', JP: '+81',
};

export function dialCodeForCountry(countryCode?: string | null): string | undefined {
  const c = (countryCode || '').trim().toUpperCase();
  return DIAL_BY_COUNTRY[c];
}

export function normalizePhone(input?: string | null, countryCode?: string | null): string | undefined {
  if (input == null) return undefined;
  const raw = String(input).trim();
  if (!raw) return undefined;
  const compact = raw.replace(/[\s().-]/g, '');
  let e164 = compact;
  if (compact.startsWith('00')) e164 = '+' + compact.slice(2);
  if (!e164.startsWith('+')) {
    const dial = dialCodeForCountry(countryCode) || '+250';
    const national = compact.replace(/^0+/, '').replace(/\D/g, '');
    if (!national) throw new BadRequestException('Invalid phone number');
    e164 = dial + national;
  } else {
    e164 = '+' + e164.slice(1).replace(/\D/g, '');
  }
  if (!E164.test(e164)) throw new BadRequestException('Invalid phone number format. Use an international number like +250788123456.');
  return e164;
}

export function isE164(value?: string | null): boolean {
  return !!value && E164.test(value.trim());
}
