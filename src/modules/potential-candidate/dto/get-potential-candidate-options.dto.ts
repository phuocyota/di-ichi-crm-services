import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import * as Validator from 'class-validator';

export class GetPotentialCandidateOptionsDto {
  @ApiProperty()
  @Validator.IsUUID()
  branchId!: string;

  @ApiPropertyOptional()
  @Validator.IsOptional()
  @Validator.IsString()
  q?: string;

  @ApiPropertyOptional({ default: 100, minimum: 1, maximum: 100 })
  @Type(() => Number)
  @Validator.IsInt()
  @Validator.Min(1)
  @Validator.Max(100)
  limit = 100;
}
