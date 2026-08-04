import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';

export class GetScheduleDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường classId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  classId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường teacherId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  teacherId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường roomId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  roomId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường branchId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  branchId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường startAt' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  startAt?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường endAt' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  endAt?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường status' })
  @Validator.IsOptional()
  @Validator.IsIn([
    'active',
    'upcoming',
    'checked',
    'conflict',
    'cancelled',
    'makeup',
  ])
  @Validator.IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường parentScheduleId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  parentScheduleId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường cancelledAt' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  cancelledAt?: string;
}
