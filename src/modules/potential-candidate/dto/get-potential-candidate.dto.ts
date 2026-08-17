import { Transform, Type } from 'class-transformer';
import { IsEnum, IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export const POTENTIAL_CANDIDATE_SORT_FIELDS = [
  'createdAt',
  'updatedAt',
  'name',
  'code',
] as const;

export enum SortOrder {
  ASC = 'asc',
  DESC = 'desc',
}

export class GetPotentialCandidateDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 20;

  @ApiPropertyOptional({
    default: 'createdAt',
    enum: POTENTIAL_CANDIDATE_SORT_FIELDS,
  })
  @IsOptional()
  @IsIn(POTENTIAL_CANDIDATE_SORT_FIELDS)
  sortBy: (typeof POTENTIAL_CANDIDATE_SORT_FIELDS)[number] = 'createdAt';

  @ApiPropertyOptional({ default: SortOrder.DESC, enum: SortOrder })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.toLowerCase() : value,
  )
  @IsEnum(SortOrder)
  sortOrder: SortOrder = SortOrder.DESC;
}
