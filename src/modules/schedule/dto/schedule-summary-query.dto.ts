import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import * as Validator from 'class-validator';
import { ScheduleStatus } from '../schedule.enum';

export class ScheduleSummaryQueryDto {
  @ApiProperty({ format: 'date-time' })
  @Validator.IsDateString()
  startAt!: string;

  @ApiProperty({ format: 'date-time' })
  @Validator.IsDateString()
  endAt!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  branchId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  courseId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  classId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  teacherId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  roomId?: string;

  @ApiPropertyOptional({ enum: ScheduleStatus })
  @Validator.IsOptional()
  @Validator.IsEnum(ScheduleStatus)
  status?: ScheduleStatus;
}
