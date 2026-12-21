import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { AI_LANGUAGES } from '../../safety/ai-safety.service';

export class SearchProvidersToolDto {
  @IsOptional() @IsString() @MaxLength(200) q?: string;
  @IsOptional() @IsString() @MaxLength(120) service?: string;
  @IsOptional() @IsString() @MaxLength(120) category?: string;
  @IsOptional() @IsUUID() serviceId?: string;
  @IsOptional() @IsUUID() categoryId?: string;
  @IsOptional() @Type(() => Number) @IsLatitude() lat?: number;
  @IsOptional() @Type(() => Number) @IsLongitude() lng?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(1) @Max(200) radiusKm?: number;
  @IsOptional() @Type(() => Boolean) @IsBoolean() verifiedOnly?: boolean;
  @IsOptional() @Type(() => Boolean) @IsBoolean() availableNow?: boolean;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(20) limit?: number;
}

export class ListServicesToolDto {
  @IsOptional() @IsString() @MaxLength(200) q?: string;
  @IsOptional() @IsUUID() categoryId?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(30) limit?: number;
}

export class GetProviderToolDto {
  @IsUUID() providerId!: string;
}

export class CheckAvailabilityToolDto {
  @IsUUID() providerId!: string;
}

export class FindForMeToolDto {
  @IsString() @MaxLength(500) message!: string;
  @IsOptional() @IsIn(AI_LANGUAGES) language?: string;
  @IsOptional() @Type(() => Number) @IsLatitude() lat?: number;
  @IsOptional() @Type(() => Number) @IsLongitude() lng?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(20) limit?: number;
}
