import { Transform } from 'class-transformer';
import { IsString, IsUUID, Matches } from 'class-validator';

export class AdminCodeDto {
  /** Given after the right password; says which login this code belongs to. */
  @IsUUID()
  challenge: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.replace(/\s/g, '') : value))
  @IsString()
  @Matches(/^\d{6}$/, { message: 'The code has 6 numbers.' })
  code: string;
}
