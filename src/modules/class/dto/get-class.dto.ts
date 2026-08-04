import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';

export class GetClassDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường code' })
  @Validator.IsOptional()
  @Validator.IsString()
  code?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường courseId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  courseId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường name' })
  @Validator.IsOptional()
  @Validator.IsString()
  name?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường maxSize' })
  @Validator.IsOptional()
  @Transformer.Type(() => Number)
  @Validator.IsInt()
  @Validator.Min(0)
  maxSize?: number;

  @ApiPropertyOptional({ description: 'Lọc theo trường startDate' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường endDate' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  endDate?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường status' })
  @Validator.IsOptional()
  @Validator.IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường deletedAt' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  deletedAt?: string;
}
