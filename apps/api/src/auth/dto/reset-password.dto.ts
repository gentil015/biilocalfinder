import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { AccountContactDto } from './account-contact.dto';

export class ResetPasswordDto extends AccountContactDto {
  @ApiProperty({ description: 'The 6-digit code from the email or SMS' })
  @IsString()
  @MaxLength(100)
  token: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  newPassword: string;
}
