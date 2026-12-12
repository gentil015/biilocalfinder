import { IsArray, IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpsertAiKnowledgeDto {
  @IsString() @MaxLength(160) title!: string;
  @IsString() @MaxLength(8000) content!: string;
  @IsOptional() @IsString() @MaxLength(8) language?: string;
  @IsOptional() @IsArray() tags?: string[];
  @IsOptional() @IsBoolean() isActive?: boolean;
}
