import { BadRequestException, ConflictException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { FinishSetupDto } from './dto/finish-setup.dto';
import { ProviderSetupService } from './provider-setup.service';

const LEAKS = '11111111-1111-4111-8111-111111111111';
const PIPES = '22222222-2222-4222-8222-222222222222';
const dto = {
  agreed: true,
  businessName: 'Bright Plumbing',
  phone: '+250788000222',
  services: [
    { serviceId: LEAKS, priceType: 'STARTING_FROM' as const, basePrice: 5000 },
    { serviceId: PIPES, priceType: 'CUSTOM_QUOTE' as const },
  ],
  location: { latitude: -1.97, longitude: 30.1, city: 'Kicukiro' },
};

describe('ProviderSetupService', () => {
  let prisma: any, providers: any, offerings: any, notifications: any, auditLog: any, service: ProviderSetupService;

  beforeEach(() => {
    prisma = { user: { findUnique: jest.fn().mockResolvedValue({ role: 'PROVIDER', status: 'ACTIVE' }) } };
    providers = {
      getOnboardingState: jest.fn().mockResolvedValue({ providerType: 'INDIVIDUAL', onboardingStep: 'PROFILE_DETAILS' }),
      selectProviderType: jest.fn(),
      updateOnboardingProfile: jest.fn(),
      setLocation: jest.fn(),
      completeOnboarding: jest.fn().mockResolvedValue({ id: 'prov-1', onboardingStep: 'COMPLETED' }),
    };
    offerings = { findMine: jest.fn().mockResolvedValue([]), create: jest.fn(), update: jest.fn() };
    notifications = { notify: jest.fn() };
    auditLog = { log: jest.fn() };
    service = new ProviderSetupService(prisma, providers, offerings, notifications, auditLog);
  });

  it('takes the steps of the provider, tells them, and writes down which admin did it', async () => {
    await expect(service.finish('u1', 'admin-1', dto)).resolves.toEqual({ providerId: 'prov-1', online: true });
    expect(offerings.create).toHaveBeenCalledTimes(2);
    expect(offerings.create).toHaveBeenCalledWith('u1', dto.services[0]);
    expect(providers.setLocation).toHaveBeenCalledWith('u1', dto.location);
    expect(auditLog.log).toHaveBeenCalledWith('admin-1', 'PROVIDER_SETUP_FINISHED', 'Provider', 'prov-1', { userId: 'u1', online: true });
    expect(notifications.notify).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u1', title: 'Your page is online' }));
  });

  it('a second try changes the services the first one saved', async () => {
    offerings.findMine.mockResolvedValue([{ id: 'off-1', serviceId: LEAKS }]);
    await service.finish('u1', 'admin-1', dto);
    expect(offerings.update).toHaveBeenCalledWith('u1', 'off-1', { priceType: 'STARTING_FROM', basePrice: 5000 });
    expect(offerings.create).toHaveBeenCalledTimes(1);
  });

  it.each(['COMPLETED', 'VERIFICATION'])('never changes a profile that is %s', async (onboardingStep) => {
    providers.getOnboardingState.mockResolvedValue({ providerType: 'INDIVIDUAL', onboardingStep });
    await expect(service.finish('u1', 'admin-1', dto)).rejects.toBeInstanceOf(ConflictException);
    expect(providers.updateOnboardingProfile).not.toHaveBeenCalled();
  });

  it.each([{ role: 'CLIENT', status: 'ACTIVE' }, { role: 'PROVIDER', status: 'SUSPENDED' }])('refuses %o', async (user) => {
    prisma.user.findUnique.mockResolvedValue(user);
    await expect(service.finish('u1', 'admin-1', dto)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('does not say "online" while an admin must still decide', async () => {
    providers.completeOnboarding.mockResolvedValue({ id: 'prov-1', onboardingStep: 'VERIFICATION' });
    await expect(service.finish('u1', 'admin-1', dto)).resolves.toMatchObject({ online: false });
    expect(notifications.notify).not.toHaveBeenCalled();
  });

  it.each([
    ['all is there', {}, 0],
    ['they did not agree', { agreed: false }, 1],
    ['the same service twice', { services: [dto.services[0], dto.services[0]] }, 1],
    ['no place', { location: undefined }, 1],
    ['a wrong price', { services: [{ serviceId: LEAKS, basePrice: -5 }] }, 1],
  ])('checks the form: %s', async (_name, change, errors) => {
    expect(await validate(plainToInstance(FinishSetupDto, { ...dto, ...change }))).toHaveLength(errors);
  });
});
