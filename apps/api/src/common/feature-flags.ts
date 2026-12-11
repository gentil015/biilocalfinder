export type FeatureFlagName =
  | 'GLOBAL_REGISTRATION'
  | 'NEARBY_DISCOVERY'
  | 'GLOBAL_LANDING'
  | 'REFERRALS';

const DEFAULTS: Record<FeatureFlagName, boolean> = {
  GLOBAL_REGISTRATION: false,
  NEARBY_DISCOVERY: false,
  GLOBAL_LANDING: false,
  REFERRALS: false,
};

export function isFeatureEnabled(name: FeatureFlagName): boolean {
  const raw = process.env[`FEATURE_${name}`];
  if (raw == null || raw === '') return DEFAULTS[name];
  const v = raw.trim().toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(v)) return true;
  if (['0', 'false', 'no', 'off'].includes(v)) return false;
  return DEFAULTS[name];
}

export function featureFlags() {
  return {
    GLOBAL_REGISTRATION: isFeatureEnabled('GLOBAL_REGISTRATION'),
    NEARBY_DISCOVERY: isFeatureEnabled('NEARBY_DISCOVERY'),
    GLOBAL_LANDING: isFeatureEnabled('GLOBAL_LANDING'),
    REFERRALS: isFeatureEnabled('REFERRALS'),
  };
}
