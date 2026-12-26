import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsISO8601, IsString, MaxLength, MinLength } from 'class-validator';
import { LICENSED_CATEGORIES } from '../../providers/provider-review.service';

export class SubmitLicenceDto {
  @ApiProperty({ enum: LICENSED_CATEGORIES })
  @IsIn(LICENSED_CATEGORIES)
  category: string;

  @ApiProperty({ description: 'Name exactly as on the permit' })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  legalName: string;

  @ApiProperty({ description: 'Permit number' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  referenceNumber: string;

  @ApiProperty({ description: 'Last day the permit is valid, YYYY-MM-DD' })
  @IsISO8601({ strict: true })
  @MaxLength(10)
  expiresOn: string;

  @ApiProperty({ type: [String], description: 'Keys returned by POST /provider/verification/documents' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(3)
  @IsString({ each: true })
  @MaxLength(300, { each: true })
  documents: string[];
}
