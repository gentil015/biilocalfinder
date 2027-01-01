import { PickType } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { SearchProvidersDto } from '../search/dto/search-providers.dto';

export class GoogleBusinessesDto extends PickType(SearchProvidersDto, ['serviceId', 'categoryId', 'lat', 'lng'] as const) {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  q?: string;
}
