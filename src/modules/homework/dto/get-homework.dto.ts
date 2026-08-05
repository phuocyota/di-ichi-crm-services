import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';
import { HomeworkStatus } from '../homework.enum';

export class GetHomeworkDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường classId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  classId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường scheduleId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  scheduleId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường title' })
  @Validator.IsOptional()
  @Validator.IsString()
  title?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường deadline' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  deadline?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường status' })
  @Validator.IsOptional()
  @Validator.IsEnum(HomeworkStatus)
  status?: HomeworkStatus;
}
