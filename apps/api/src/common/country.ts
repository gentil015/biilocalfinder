import { BadRequestException } from '@nestjs/common';

export const DEFAULT_COUNTRY_CODE = 'RW';

const ISO2 = /^[A-Z]{2}$/;

export function normalizeCountryCode(value?: string | null): string {
  const v = (value ?? '').trim().toUpperCase();
  if (!v) return DEFAULT_COUNTRY_CODE;
  if (!ISO2.test(v)) throw new BadRequestException('Invalid country code');
  return v;
}

export function isValidCountryCode(value?: string | null): boolean {
  if (!value) return false;
  return ISO2.test(value.trim().toUpperCase());
}
