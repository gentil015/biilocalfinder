import { loginSchema, registerFormSchema } from '@/src/utils/validation';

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
});
