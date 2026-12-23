import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';

// These endpoints are open to anonymous visitors, so every field is bounded.

const truncate = (max: number) =>
  Transform(({ value }) => (typeof value === 'string' ? value.slice(0, max) : value));

export class AnalyticsEventDto {
  @IsString()
  @MaxLength(80)
  name!: string;

  // Accepted for older clients but ignored: the user comes from the session.
  @IsOptional()
  userId?: unknown;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  countryCode?: string;

  @IsOptional()
  @truncate(100)
  @IsString()
  sessionId?: string;

  @IsOptional()
  @truncate(40)
  @IsString()
  refCode?: string;

  @IsOptional()
  @truncate(100)
  @IsString()
  utmSource?: string;

  @IsOptional()
  @truncate(100)
  @IsString()
  utmMedium?: string;

  @IsOptional()
  @truncate(100)
  @IsString()
  utmCampaign?: string;

  @IsOptional()
  @truncate(100)
  @IsString()
  utmContent?: string;

  @IsOptional()
  @truncate(100)
  @IsString()
  utmTerm?: string;

  @IsOptional()
  @truncate(200)
  @IsString()
  landingPage?: string;

  @IsOptional()
  @IsObject()
  meta?: Record<string, unknown>;
}

export class TrackReferralDto {
  @IsString()
  @MaxLength(40)
  code!: string;

  // Accepted for older clients but ignored: the referee is the signed-in user.
  @IsOptional()
  refereeUserId?: unknown;
}

export class JoinWaitlistDto {
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() || undefined : value))
  @IsEmail()
  @MaxLength(254)
  email?: string;

  // Accepted for older clients but ignored: the user comes from the session.
  @IsOptional()
  userId?: unknown;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  countryCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  city?: string;

  @IsOptional()
  @IsIn(['provider', 'customer'])
  role?: 'provider' | 'customer';
}
