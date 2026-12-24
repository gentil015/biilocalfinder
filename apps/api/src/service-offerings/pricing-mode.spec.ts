import { BadRequestException } from '@nestjs/common';
import { OfferingPriceType, PricingMode } from '@prisma/client';
import { priceTypeForPricingMode, pricingModeForPriceType, resolvePricing } from './pricing-mode';

describe('simple pricing modes', () => {
  it('maps legacy price types to the three user-facing modes', () => {
    expect(pricingModeForPriceType('STARTING_FROM')).toBe(PricingMode.STARTING_FROM);
    expect(pricingModeForPriceType('CUSTOM_QUOTE')).toBe(PricingMode.DISCUSS);
    expect(pricingModeForPriceType('HOURLY')).toBe(PricingMode.FIXED);
    expect(priceTypeForPricingMode(PricingMode.DISCUSS)).toBe(OfferingPriceType.CUSTOM_QUOTE);
  });

  it('keeps a fixed price unchanged', () => {
    expect(resolvePricing({ pricingMode: PricingMode.FIXED, basePrice: 25000 })).toEqual({
      pricingMode: PricingMode.FIXED,
      priceType: OfferingPriceType.FIXED,
      basePrice: 25000,
    });
  });

  it('keeps a starting price unchanged', () => {
    expect(resolvePricing({ pricingMode: PricingMode.STARTING_FROM, basePrice: 15000 })).toEqual({
      pricingMode: PricingMode.STARTING_FROM,
      priceType: OfferingPriceType.STARTING_FROM,
      basePrice: 15000,
    });
  });

  it('clears the price for a negotiable service', () => {
    expect(resolvePricing({ pricingMode: PricingMode.DISCUSS, basePrice: 9999 })).toEqual({
      pricingMode: PricingMode.DISCUSS,
      priceType: OfferingPriceType.CUSTOM_QUOTE,
      basePrice: null,
    });
  });

  it('rejects a fixed or starting price without a valid amount', () => {
    expect(() => resolvePricing({ pricingMode: PricingMode.FIXED })).toThrow(BadRequestException);
    expect(() => resolvePricing({ pricingMode: PricingMode.STARTING_FROM, basePrice: -1 })).toThrow(
      BadRequestException,
    );
  });
});

describe('hourly and daily prices', () => {
  it.each(['HOURLY', 'PER_DAY'] as const)('keeps %s when it is chosen', (priceType) => {
    expect(resolvePricing({ priceType, basePrice: 5000 })).toEqual({ pricingMode: 'FIXED', priceType, basePrice: 5000 });
  });

  it('keeps the unit when only the amount changes', () => {
    const existing = { pricingMode: 'FIXED', priceType: 'HOURLY', basePrice: 5000 } as any;
    expect(resolvePricing({ basePrice: 6000 }, existing).priceType).toBe('HOURLY');
  });

  it('drops the unit when the mode no longer fits it', () => {
    const existing = { pricingMode: 'FIXED', priceType: 'HOURLY', basePrice: 5000 } as any;
    expect(resolvePricing({ pricingMode: 'STARTING_FROM' as any }, existing).priceType).toBe('STARTING_FROM');
  });
});
