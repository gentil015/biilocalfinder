import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayUnique, Equals, IsArray, IsDefined, IsOptional, IsString, MaxLength, MinLength, ValidateNested } from 'class-validator';
import { SetLocationDto } from '../../providers/dto/set-location.dto';
import { CreateOfferingDto } from '../../service-offerings/dto/create-offering.dto';

/** What a provider told an admin on the phone. */
export class FinishSetupDto {
  @ApiProperty({ description: 'The provider said yes to this' })
  @Equals(true, { message: 'Ask the provider first. They must agree.' })
  agreed: boolean;

  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  businessName: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  bio?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @ApiProperty({ type: [CreateOfferingDto] })
  @IsArray()
  @ArrayMaxSize(10)
  @ArrayUnique((service: CreateOfferingDto) => service?.serviceId, { message: 'Add each service only once.' })
  @ValidateNested({ each: true })
  @Type(() => CreateOfferingDto)
  services: CreateOfferingDto[];

  @ApiProperty({ type: SetLocationDto })
  @IsDefined()
  @ValidateNested()
  @Type(() => SetLocationDto)
  location: SetLocationDto;
}
