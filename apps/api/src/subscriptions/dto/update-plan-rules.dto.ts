import { ApiProperty } from '@nestjs/swagger';
import { IsObject } from 'class-validator';

export class UpdatePlanRulesDto {
  @ApiProperty({
    description: 'Feature key to value: true/false for a switch, a number or null (no limit) for a limit',
    example: { branches: 3, customers: true },
  })
  @IsObject()
  rules!: Record<string, unknown>;
}
