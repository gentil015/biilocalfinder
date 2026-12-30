import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Max, Min } from 'class-validator';

export class OnTheWayDto {
  @ApiProperty({ example: 20, description: 'How many minutes until the provider is there' })
  @IsInt()
  @Min(5)
  @Max(180)
  minutes: number;
}
