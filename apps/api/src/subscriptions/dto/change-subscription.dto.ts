import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsISO8601, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class ChangeSubscriptionDto {
  @ApiProperty()
  @IsUUID()
  planId: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

// A real class rather than an intersection type: ValidationPipe cannot see
// through `Dto & {...}`, so an inline type is accepted completely unvalidated.
export class AdminChangeSubscriptionDto extends ChangeSubscriptionDto {
  @ApiProperty({ required: false, enum: ['ACTIVE', 'SUSPENDED', 'CANCELLED'] })
  @IsOptional()
  @IsIn(['ACTIVE', 'SUSPENDED', 'CANCELLED'])
  status?: 'ACTIVE' | 'SUSPENDED' | 'CANCELLED';

  @ApiProperty({ required: false })
  @IsOptional()
  @IsISO8601()
  endDate?: string;
}
