import { Transform } from 'class-transformer';
import { IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export const EVERY_MONTHS = [1, 3, 6, 12] as const;

export class UpdateHomeReminderDto {
  @IsIn(EVERY_MONTHS)
  everyMonths!: number;
}

export class CreateHomeReminderDto extends UpdateHomeReminderDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  title!: string;

  /** A finished job of this client: who did it and what it was come from there. */
  @IsOptional()
  @IsUUID()
  bookingId?: string;
}
