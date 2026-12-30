import { Type } from 'class-transformer';
import { IsBoolean, IsNumber, Matches, Max, Min, ValidateIf } from 'class-validator';

export class AnswerHireDto {
  @IsBoolean()
  hired: boolean;

  /** What the client paid. */
  @ValidateIf((dto: AnswerHireDto) => dto.hired)
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  @Max(1_000_000_000)
  price?: number;

  /** The day of the work, YYYY-MM-DD. */
  @ValidateIf((dto: AnswerHireDto) => dto.hired)
  @Matches(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, { message: 'Choose the day of the work.' })
  doneOn?: string;
}

export class ConfirmHireDto {
  @IsBoolean()
  yes: boolean;
}
