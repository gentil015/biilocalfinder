import { loginSchema, providerOnboardingFormSchema, registerFormSchema } from '@/src/utils/validation';

describe('validation schemas', () => {
  it('accepts valid login details', () => {
    expect(loginSchema.safeParse({ email: 'CLIENT@Example.com', password: 'secret' }).success).toBe(true);
  });

  it('accepts a phone number to sign in, but not an empty field', () => {
    expect(loginSchema.safeParse({ email: '+250788123456', password: 'secret' }).success).toBe(true);
    expect(loginSchema.safeParse({ email: ' ', password: 'secret' }).success).toBe(false);
  });

  it('requires terms acceptance for registration', () => {
    const base = {
      firstName: 'Aline',
      lastName: 'Umuhoza',
      email: 'aline@example.com',
      password: 'password123',
      role: 'CLIENT' as const,
    };
    expect(registerFormSchema.safeParse({ ...base, termsAccepted: false }).success).toBe(false);
    expect(registerFormSchema.safeParse({ ...base, termsAccepted: true }).success).toBe(true);
  });

  it('signs up with a phone number and no email', () => {
    const base = { firstName: 'Aline', lastName: 'Umuhoza', email: '', password: 'password123', role: 'CLIENT' as const, termsAccepted: true };
    expect(registerFormSchema.safeParse({ ...base, phone: '0788123456' }).success).toBe(true);
    expect(registerFormSchema.safeParse({ ...base, phone: '' }).success).toBe(false);
  });
});

it('offers only the four kinds of provider that have plans', () => {
  const base = { businessName: 'Ana' };
  for (const providerType of ['INDIVIDUAL', 'TEAM', 'BUSINESS', 'AGENCY']) {
    expect(providerOnboardingFormSchema.safeParse({ ...base, providerType }).success).toBe(true);
  }
  expect(providerOnboardingFormSchema.safeParse({ ...base, providerType: 'TECHNICIAN' }).success).toBe(false);
});
