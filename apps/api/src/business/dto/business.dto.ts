import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize, IsArray, IsBoolean, IsEmail, IsInt, IsNumber, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength, ValidateIf,
} from 'class-validator';

const MAX_MONEY = 1_000_000_000;

export class SavedOfferDto {
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(80)
  name!: string;

  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsNumber() @Min(0) @Max(MAX_MONEY)
  price?: number;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(100)
  estimatedDuration?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(1000)
  materials?: string;

  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() @ArrayMaxSize(20) @IsString({ each: true }) @MaxLength(200, { each: true })
  includedItems?: string[];

  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() @ArrayMaxSize(20) @IsString({ each: true }) @MaxLength(200, { each: true })
  excludedItems?: string[];
}

export class BranchDto {
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(80)
  name!: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200)
  address?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(30)
  phone?: string;
}

export class SetMemberBranchDto {
  @ApiProperty({ nullable: true }) @ValidateIf((_, value) => value !== null) @IsUUID()
  branchId!: string | null;
}

export class CustomerNoteDto {
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(1000)
  body!: string;
}

/** Leaving a field out changes nothing; null clears it. */
export class PlanBookingDto {
  @ApiPropertyOptional({ nullable: true }) @ValidateIf((_, value) => value !== undefined && value !== null) @IsUUID()
  branchId?: string | null;

  @ApiPropertyOptional({ nullable: true, description: 'Expected length in minutes, up to 14 days' })
  @ValidateIf((_, value) => value !== undefined && value !== null) @IsInt() @Min(15) @Max(20160)
  expectedMinutes?: number | null;

  @ApiPropertyOptional({ description: 'The provider confirms the client paid them' }) @IsOptional() @IsBoolean()
  clientPaid?: boolean;
}

export class ManagedProviderDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(150)
  name?: string;

  @ApiProperty({ description: 'The email of their account here. The invitation goes to it.' }) @IsEmail()
  email!: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(30)
  phone?: string;
}

export class PassJobDto {
  @ApiProperty({ description: 'Row in the managed provider list' }) @IsUUID()
  managedProviderId!: string;

  @ApiPropertyOptional({ description: 'What the agency will pay the provider' }) @IsOptional() @Type(() => Number) @IsNumber() @Min(0) @Max(MAX_MONEY)
  providerShare?: number;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(1000)
  note?: string;
}

export class AnswerDto {
  @ApiProperty() @IsBoolean()
  accept!: boolean;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500)
  reason?: string;
}

export class ProviderPaidDto {
  @ApiProperty() @IsBoolean()
  paid!: boolean;
}
