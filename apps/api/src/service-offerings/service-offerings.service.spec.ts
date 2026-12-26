import { BadRequestException } from '@nestjs/common';
import { ServiceOfferingsService } from './service-offerings.service';

describe('ServiceOfferingsService.validateAttributeValues', () => {
  let service: ServiceOfferingsService;
  let categories: any;

  const droneAttr = { id: 'attr-drone', name: 'Drone Available', isRequired: false };
  const resolutionAttr = { id: 'attr-res', name: 'Camera Resolution', isRequired: true };

  beforeEach(() => {
    categories = {
      getAttributesForCategory: jest.fn().mockResolvedValue([droneAttr, resolutionAttr]),
      validateAttributeValue: jest.fn((attribute: any, raw: unknown) => ({
        textValue: typeof raw === 'string' ? raw : null,
        numberValue: null,
        booleanValue: typeof raw === 'boolean' ? raw : null,
        jsonValue: null,
      })),
    };
    service = new ServiceOfferingsService(
      {} as any,
      categories,
      { record: jest.fn() } as any,
      { enqueueReindex: jest.fn() } as any,
      { resolveForUser: jest.fn() } as any,
      { assertCanAddService: jest.fn() } as any,
      { notify: jest.fn() } as any,
      { getUrl: jest.fn((key: string) => `https://cdn/${key}`) } as any,
      {} as any,
    );
  });

  it('rejects a value keyed by an attribute id that does not belong to this category', async () => {
    await expect(
      service.validateAttributeValues('cat-1', { 'some-other-category-attr-id': true }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('requires a value for a required attribute when not in partial mode', async () => {
    await expect(
      service.validateAttributeValues('cat-1', { 'attr-drone': true }), // missing required attr-res
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('does not require missing attributes when in partial (update) mode', async () => {
    await expect(
      service.validateAttributeValues('cat-1', { 'attr-drone': true }, { partial: true }),
    ).resolves.toBeDefined();
  });

  it('produces one normalized entry per submitted attribute', async () => {
    const result = await service.validateAttributeValues(
      'cat-1',
      { 'attr-drone': true, 'attr-res': '4K' },
      { partial: true },
    );
    expect(result).toHaveLength(2);
    expect(result.find((r) => r.attributeId === 'attr-drone')?.attributeName).toBe('Drone Available');
  });
});

describe('ServiceOfferingsService.findPublic', () => {
  it('never exposes contact, legal or exact-address details', async () => {
    const prisma: any = {
      serviceOffering: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'o-1',
          provider: {
            id: 'p-1',
            businessName: 'Acme',
            phone: '+250788123456',
            registrationNumber: 'REG-1',
            representativeName: 'Ada',
            adminBadge: null,
            user: { adminBadge: null },
            location: { id: 'l-1', label: null, city: 'Kigali', country: 'Rwanda', addressLine: 'KG 1 Ave 5', latitude: -1.94412, longitude: 30.06191 },
          },
        }),
      },
    };
    const service = new ServiceOfferingsService(prisma, ...([{}, { record: jest.fn() }, {}, {}, {}, {}, {}, {}] as any[] as [any, any, any, any, any, any, any, any]));

    const json = JSON.stringify(await service.findPublic('o-1'));

    expect(json).toContain('Acme');
    for (const secret of ['+250788123456', 'REG-1', 'Ada', 'KG 1 Ave 5', '-1.94412']) expect(json).not.toContain(secret);
    // Suspended or hidden providers are excluded by the query itself.
    expect(prisma.serviceOffering.findFirst.mock.calls[0][0].where.provider.verificationStatus).toEqual({ not: 'SUSPENDED' });
    expect(prisma.serviceOffering.findFirst.mock.calls[0][0].where.provider.onboardingStep).toBe('COMPLETED');
  });
});
