import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';
import { StudentStatus } from 'src/common/enum/student-status.enum';

export class StudentStatusHistoryResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường studentId', required: true })
  studentId!: string;

  @ApiProperty({
    description: 'Trường fromStatus',
    required: false,
    enum: StudentStatus,
  })
  fromStatus?: StudentStatus | null;

  @ApiProperty({
    description: 'Trường toStatus',
    required: true,
    enum: StudentStatus,
  })
  toStatus!: StudentStatus;

  @ApiProperty({ description: 'Trường fromDate', required: false })
  fromDate?: string | null;

  @ApiProperty({ description: 'Trường toDate', required: false })
  toDate?: string | null;

  @ApiProperty({ description: 'Trường reason', required: false })
  reason?: string | null;

  @ApiProperty({ description: 'Trường actorId', required: false })
  actorId?: string | null;
}

export class StudentStatusHistoryListResponseDto extends PaginationResponseDto<StudentStatusHistoryResponseDto> {
  @ApiProperty({
    description: 'Danh sách Lịch sử trạng thái học viên',
    type: [StudentStatusHistoryResponseDto],
  })
  declare data: StudentStatusHistoryResponseDto[];
}
