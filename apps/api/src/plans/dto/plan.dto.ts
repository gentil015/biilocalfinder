import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min } from 'class-validator';
import { EVENT_KINDS, EventKind, THINGS, Thing } from '../event-kinds';

const trimmed = Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

/** In a change, a missing field stays as it is and null clears it. */
export class PlanDetailsDto {
  @IsOptional()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, { message: 'date must look like 2027-03-20' })
  date?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100_000)
  guests?: number | null;

  @IsOptional()
  @trimmed
  @IsString()
  @MaxLength(200)
  place?: string | null;
}

export class CreatePlanDto extends PlanDetailsDto {
  @IsIn(Object.keys(EVENT_KINDS))
  kind!: EventKind;
}

/** Something from our list, or the client's own words. */
export class AddItemDto {
  @IsOptional()
  @IsIn(Object.keys(THINGS))
  key?: Thing;

  @IsOptional()
  @trimmed
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name?: string;
}

export class UpdateItemDto {
  @IsOptional()
  @IsBoolean()
  done?: boolean;

  /** The request that was sent for this thing. */
  @IsOptional()
  @IsUUID()
  requestId?: string;
}
