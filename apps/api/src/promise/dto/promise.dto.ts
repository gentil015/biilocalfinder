import { PromiseReason, PromiseStatus } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

const Trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

export class AskPromiseDto {
  @IsEnum(PromiseReason)
  reason!: PromiseReason;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(1000)
  note?: string;
}

export class UpdatePromiseDto {
  @IsOptional()
  @IsEnum(PromiseStatus)
  status?: PromiseStatus;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(1000)
  adminNote?: string;
}
