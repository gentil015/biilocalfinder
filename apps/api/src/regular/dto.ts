import { IsBoolean, IsDateString, IsEnum, IsUUID } from 'class-validator';
import { RegularEvery } from '@prisma/client';

export class AskRegularDto {
  @IsUUID()
  bookingId: string;

  @IsEnum(RegularEvery)
  every: RegularEvery;

  /** Day and hour of the first visit. */
  @IsDateString()
  startAt: string;
}

export class AnswerRegularDto {
  @IsBoolean()
  yes: boolean;
}
