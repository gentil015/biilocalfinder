import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class AcceptQuoteDto {
  @ApiProperty({
    required: false,
    description: 'The price offer being accepted. Omit to accept the quote as it stands.',
  })
  @IsOptional()
  @IsUUID()
  revisionId?: string;
}
