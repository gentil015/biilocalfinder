import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class RegisterExpoPushSubscriptionDto {
  @ApiProperty({ description: 'Expo push token returned by expo-notifications.' })
  @IsString()
  @Matches(/^ExponentPushToken\[.+\]$/, { message: 'Invalid Expo push token' })
  @MaxLength(256)
  token: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  deviceName?: string;
}
