import { GuideUnit } from '@prisma/client';
import { IsBoolean, IsEnum, IsInt, Max, Min } from 'class-validator';

export class SavePriceDto {
  @IsEnum(GuideUnit)
  unit!: GuideUnit;

  @IsInt()
  @Min(100)
  @Max(100_000_000)
  low!: number;

  @IsInt()
  @Min(100)
  @Max(100_000_000)
  high!: number;

  @IsBoolean()
  withoutParts!: boolean;

  @IsBoolean()
  published!: boolean;
}
