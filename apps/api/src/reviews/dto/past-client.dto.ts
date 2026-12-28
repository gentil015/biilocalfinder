import { Transform } from 'class-transformer';
import { IsIn, IsNotEmpty, IsString, Length, MaxLength } from 'class-validator';

const Trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

export class InvitePastClientDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  name!: string;
}

export class PastClientWordsDto extends InvitePastClientDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  phone!: string;

  @Trim()
  @IsString()
  @Length(3, 100)
  work!: string;

  @Trim()
  @IsString()
  @Length(10, 800)
  comment!: string;
}

export class DecidePastClientDto {
  @IsIn(['SHOWN', 'REFUSED'])
  status!: 'SHOWN' | 'REFUSED';
}
