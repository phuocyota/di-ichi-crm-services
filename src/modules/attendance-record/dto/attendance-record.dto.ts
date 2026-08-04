import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class AttendanceRecordResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường scheduleId', required: true })
  scheduleId!: string;

  @ApiProperty({ description: 'Trường studentId', required: true })
  studentId!: string;

  @ApiProperty({ description: 'Trường checkedInAt', required: true })
  checkedInAt!: string;
}

export class AttendanceRecordListResponseDto extends PaginationResponseDto<AttendanceRecordResponseDto> {
  @ApiProperty({
    description: 'Danh sách Ghi nhận có mặt',
    type: [AttendanceRecordResponseDto],
  })
  declare data: AttendanceRecordResponseDto[];
}
