import { ProviderOnboardingStep } from './api';

// Single source of truth for "where does this step live"
export function onboardingStepPath(step: ProviderOnboardingStep): string {
  switch (step) {
    // Type and profile are one screen; the API still tracks them separately.
    case 'TYPE_SELECTION':
    case 'PROFILE_DETAILS':
      return '/provider/onboarding';
    case 'SERVICES_SETUP':
      return '/provider/onboarding/services';
    // Finished, and waiting for our approval.
    case 'VERIFICATION':
      return '/provider/onboarding/review';
    case 'COMPLETED':
      return '/provider/dashboard';
    default:
      return '/provider/onboarding';
  }
}
