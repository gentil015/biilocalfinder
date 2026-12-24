import { BadRequestException } from '@nestjs/common';
import { OfferingPriceType, PricingMode } from '@prisma/client';

export interface PricingInput {
  pricingMode?: PricingMode;
  priceType?: OfferingPriceType;
  basePrice?: number | null;
}

export interface ResolvedPricing {
  pricingMode: PricingMode;
  priceType: OfferingPriceType;
  basePrice: number | null;
}

export function pricingModeForPriceType(priceType?: OfferingPriceType | string | null): PricingMode {
  if (priceType === 'STARTING_FROM') return PricingMode.STARTING_FROM;
  if (priceType === 'CUSTOM_QUOTE') return PricingMode.DISCUSS;
  return PricingMode.FIXED;
}

export function priceTypeForPricingMode(mode: PricingMode): OfferingPriceType {
  if (mode === PricingMode.STARTING_FROM) return OfferingPriceType.STARTING_FROM;
  if (mode === PricingMode.DISCUSS) return OfferingPriceType.CUSTOM_QUOTE;
  return OfferingPriceType.FIXED;
}

export function resolvePricing(input: PricingInput, existing?: ResolvedPricing): ResolvedPricing {
  const mode =
    input.pricingMode ??
    pricingModeForPriceType(input.priceType ?? existing?.priceType) ??
    pricingModeForPriceType(existing?.priceType);

  if (mode === PricingMode.DISCUSS) {
    return {
      pricingMode: mode,
      priceType: OfferingPriceType.CUSTOM_QUOTE,
      basePrice: null,
    };
  }

  const rawPrice = input.basePrice !== undefined ? input.basePrice : existing?.basePrice;
  const price = rawPrice == null ? null : Number(rawPrice);
  if (price === null || !Number.isFinite(price) || price < 0) {
    throw new BadRequestException(
      mode === PricingMode.STARTING_FROM
        ? 'Enter the starting price for this service.'
        : 'Enter the fixed price for this service.',
    );
  }

  // "Per hour" and "per day" are kinds of fixed price. Keep them when they fit
  // the mode; falling back to the mode's default turned hourly rates into
  // one-off prices without telling anyone.
  const requested = input.priceType ?? existing?.priceType;
  const keepsUnit = requested != null && pricingModeForPriceType(requested) === mode;
  return {
    pricingMode: mode,
    priceType: keepsUnit ? requested : priceTypeForPricingMode(mode),
    basePrice: price,
  };
}
