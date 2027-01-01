import { FindSomeoneStatus } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEnum, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

const Trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

export class FindSomeoneDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  need!: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  place!: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  phone!: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  sessionId?: string;

  /** The business on Google Maps they want us to call. Google lets us keep this id, and nothing else about it. */
  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{10,300}$/)
  googlePlaceId?: string;

  /** People never see this field; programs that fill in every field do. */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  website?: string;
}

export class UpdateFindSomeoneDto {
  @IsOptional()
  @IsEnum(FindSomeoneStatus)
  status?: FindSomeoneStatus;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(1000)
  note?: string;
}
