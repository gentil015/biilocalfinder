import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsISO8601, IsOptional, IsString, IsUUID, MaxLength, MinLength, ValidateNested } from 'class-validator';

export class CheckedLicenceDto {
  @ApiProperty({ description: 'The permit the admin looked at' })
  @IsUUID()
  id: string;

  @ApiProperty({ description: 'Last valid day as printed on the permit, YYYY-MM-DD' })
  @IsISO8601({ strict: true })
  @MaxLength(10)
  expiresOn: string;
}

export class ReviewProviderApplicationDto {
  @ApiPropertyOptional({
    description: 'Shown to the applicant. Required when rejecting, so they know what to fix.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;

  @ApiPropertyOptional({ type: [CheckedLicenceDto], description: 'Every permit waiting on this profile' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => CheckedLicenceDto)
  licences?: CheckedLicenceDto[];
}

export class RejectProviderApplicationDto {
  @ApiProperty({ description: 'Required: the applicant is told why.' })
  @IsString()
  @MinLength(3)
  @MaxLength(1000)
  reason: string;
}