// Phone is an optional profile field now, but an older deployed API build can
// still return ADD_PHONE / VERIFY_PHONE in `nextSteps`. Drop those so a stale
// backend can never prompt the user to verify a phone number.
const LEGACY_PHONE_STEPS = new Set(['ADD_PHONE', 'VERIFY_PHONE']);

export function withoutPhoneVerificationSteps(steps: string[]): string[] {
  return steps.filter((step) => !LEGACY_PHONE_STEPS.has(step));
}
