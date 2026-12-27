import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreatePortfolioDto {
  @ApiProperty()
  @IsString()
  @MaxLength(120)
  title: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  description?: string;

  // "Category" (spec §6) — tags the project to one of the provider's own
  // services so clients can filter the portfolio gallery. Validated against
  // the provider's own offerings in PortfolioService, not here.
  @ApiProperty({ required: false, description: "One of the provider's own service IDs" })
  @IsOptional()
  @IsString()
  serviceId?: string;

  @ApiProperty({ required: false, description: 'When the work was done (ISO date)' })
  @IsOptional()
  @IsDateString()
  projectDate?: string;

  @ApiProperty({ required: false, description: 'Answers for this trade, from GET /providers/me/portfolios/styles' })
  @IsOptional()
  @IsObject()
  details?: Record<string, string[]>;

  @ApiProperty({ required: false, description: 'A mix or video on a known site such as YouTube' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  link?: string;
}
