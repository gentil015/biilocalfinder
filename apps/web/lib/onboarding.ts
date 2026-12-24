import { ProviderOnboardingStep } from './api';

// Single source of truth for "where does this step live"
export function onboardingStepPath(step: ProviderOnboardingStep): string {
  switch (step) {
    // Type and profile are one screen; the API still tracks them separately.
    case 'TYPE_SELECTION':
    case 'PROFILE_DETAILS':
      return '/provider/onboarding';
    case 'SERVICES_SETUP':
    case 'VERIFICATION':
      return '/provider/onboarding/services';
    case 'COMPLETED':
      return '/provider/dashboard';
    default:
      return '/provider/onboarding';
  }
}
