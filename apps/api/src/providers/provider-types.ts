import { ProviderType } from '@prisma/client';

// The kinds of provider people can choose. The database enum also holds
// FREELANCER, TECHNICIAN and MOBILE_SERVICE from an older sign-up form: they
// have no plans and all mean "I work alone", so nobody may pick them any more.
export const SELECTABLE_PROVIDER_TYPES = ['INDIVIDUAL', 'TEAM', 'BUSINESS', 'AGENCY'] as const satisfies readonly ProviderType[];
export const PROVIDER_TYPE_MESSAGE = `Choose one of: ${SELECTABLE_PROVIDER_TYPES.join(', ')}`;
