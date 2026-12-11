export type LaunchRegionStatus = 'live' | 'waitlist' | 'off';

export interface LaunchRegion {
  countryCode: string;
  status: LaunchRegionStatus;
  currency?: string; // display only
}

// Small config, code-change free for adding countries.
export const LAUNCH_REGIONS: LaunchRegion[] = [
  { countryCode: 'RW', status: 'live', currency: 'RWF' },
  { countryCode: 'KE', status: 'waitlist', currency: 'KES' },
  { countryCode: 'UG', status: 'waitlist', currency: 'UGX' },
  { countryCode: 'TZ', status: 'waitlist', currency: 'TZS' },
  { countryCode: 'BI', status: 'waitlist', currency: 'BIF' },
  { countryCode: 'CD', status: 'waitlist', currency: 'CDF' },
];

export function getLaunchRegion(countryCode: string): LaunchRegion {
  const code = countryCode.trim().toUpperCase();
  return LAUNCH_REGIONS.find((r) => r.countryCode === code) ?? { countryCode: code, status: 'waitlist' };
}

export function isLiveRegion(countryCode: string): boolean {
  return getLaunchRegion(countryCode).status === 'live';
}
