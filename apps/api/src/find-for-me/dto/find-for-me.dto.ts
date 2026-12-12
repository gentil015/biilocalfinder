import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { SEARCH_ASSIST_LANGUAGES } from '../../search-assist/search-assist.interface';

// The AI search interpreter's own cap is 500 chars; the conversation carries
// the original request plus refinements, so each turn stays short here too.
export const MAX_FIND_FOR_ME_TEXT_LENGTH = 500;
export const MAX_FIND_FOR_ME_HISTORY = 8;

export class FindForMeMessageDto {
  @IsIn(['user', 'assistant'])
  role!: 'user' | 'assistant';

  @IsString()
  @MaxLength(MAX_FIND_FOR_ME_TEXT_LENGTH)
  text!: string;
}

export class FindForMeDto {
  // Explicit opt-in to sending this text to a third-party AI provider, the
  // same contract as /search-assist/parse and /customer-assist/chat.
  @IsBoolean()
  consentToProcess!: boolean;

  @IsString()
  @MaxLength(MAX_FIND_FOR_ME_TEXT_LENGTH)
  message!: string;

  // Prior turns, oldest first. The endpoint is stateless: the client carries
  // the conversation so a refinement ("only verified ones", "cheaper") can be
  // understood in context.
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_FIND_FOR_ME_HISTORY)
  @ValidateNested({ each: true })
  @Type(() => FindForMeMessageDto)
  history?: FindForMeMessageDto[];

  @IsOptional()
  @IsIn(SEARCH_ASSIST_LANGUAGES)
  language?: (typeof SEARCH_ASSIST_LANGUAGES)[number];

  @IsOptional()
  @Type(() => Number)
  @IsLatitude()
  lat?: number;

  @IsOptional()
  @Type(() => Number)
  @IsLongitude()
  lng?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(200)
  radiusKm?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;
}
