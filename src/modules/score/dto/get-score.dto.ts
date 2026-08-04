import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';

export class GetScoreDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường studentId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  studentId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường classId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  classId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường scheduleId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  scheduleId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường teacherId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  teacherId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường title' })
  @Validator.IsOptional()
  @Validator.IsString()
  title?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường subject' })
  @Validator.IsOptional()
  @Validator.IsString()
  subject?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường scoreDate' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  scoreDate?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường score' })
  @Validator.IsOptional()
  @Transformer.Type(() => Number)
  @Validator.IsNumber()
  @Validator.Min(0)
  score?: number;

  @ApiPropertyOptional({ description: 'Lọc theo trường maxScore' })
  @Validator.IsOptional()
  @Transformer.Type(() => Number)
  @Validator.IsNumber()
  @Validator.Min(0)
  maxScore?: number;

  @ApiPropertyOptional({ description: 'Lọc theo trường rank' })
  @Validator.IsOptional()
  @Transformer.Type(() => Number)
  @Validator.IsInt()
  @Validator.Min(0)
  rank?: number;
}
