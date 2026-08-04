import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';

export class GetClassWeeklyScheduleDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường classId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  classId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường weekday' })
  @Validator.IsOptional()
  @Transformer.Type(() => Number)
  @Validator.IsInt()
  @Validator.Min(0)
  weekday?: number;

  @ApiPropertyOptional({ description: 'Lọc theo trường startTime' })
  @Validator.IsOptional()
  @Validator.IsString()
  startTime?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường endTime' })
  @Validator.IsOptional()
  @Validator.IsString()
  endTime?: string;
}
