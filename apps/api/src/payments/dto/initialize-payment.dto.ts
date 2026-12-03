import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class InitializePaymentDto {
  @ApiProperty()
  @IsUUID()
  planId: string;
}
