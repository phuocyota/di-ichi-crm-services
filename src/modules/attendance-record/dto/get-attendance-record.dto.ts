import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';

export class GetAttendanceRecordDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường scheduleId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  scheduleId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường studentId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  studentId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường checkedInAt' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  checkedInAt?: string;
}
