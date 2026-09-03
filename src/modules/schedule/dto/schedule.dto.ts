import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';
import { ScheduleStatus } from '../schedule.enum';

export class ScheduleResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường classId', required: true })
  classId!: string;

  @ApiProperty({ description: 'Trường teacherId', required: true })
  teacherId!: string;

  @ApiProperty({ description: 'Trường roomId', required: false })
  roomId?: string | null;

  @ApiProperty({ description: 'Trường branchId', required: true })
  branchId!: string;

  @ApiProperty({ description: 'Trường startAt', required: true })
  startAt!: string;

  @ApiProperty({ description: 'Trường endAt', required: true })
  endAt!: string;

  @ApiProperty({
    description: 'Trường status',
    required: true,
    enum: ScheduleStatus,
  })
  status!: ScheduleStatus;

  @ApiProperty({ description: 'Trường lessonNote', required: false })
  lessonNote?: string | null;

  @ApiProperty({ description: 'Trường teacherNote', required: false })
  teacherNote?: string | null;

  @ApiProperty({ description: 'Trường parentScheduleId', required: false })
  parentScheduleId?: string | null;

  @ApiProperty({ description: 'Trường cancelledAt', required: false })
  cancelledAt?: string | null;

  @ApiProperty({ required: false, nullable: true, format: 'date-time' })
  teacherConfirmedAt?: string | null;

  @ApiProperty({ required: false, nullable: true, format: 'uuid' })
  teacherConfirmedBy?: string | null;

  @ApiProperty({ required: false, nullable: true, format: 'date-time' })
  livekitRoomCreatedAt?: string | null;
}

export class ScheduleListResponseDto extends PaginationResponseDto<ScheduleResponseDto> {
  @ApiProperty({
    description: 'Danh sách Buổi học',
    type: [ScheduleResponseDto],
  })
  declare data: ScheduleResponseDto[];
}
