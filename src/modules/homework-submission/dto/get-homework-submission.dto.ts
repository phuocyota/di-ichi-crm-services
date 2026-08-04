import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';

export class GetHomeworkSubmissionDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường homeworkId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  homeworkId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường studentId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  studentId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường status' })
  @Validator.IsOptional()
  @Validator.IsIn(['submitted', 'missing', 'late'])
  @Validator.IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường submittedAt' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  submittedAt?: string;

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

  @ApiPropertyOptional({ description: 'Lọc theo trường markedBy' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  markedBy?: string;
}
