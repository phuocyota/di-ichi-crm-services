import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class ClassWeeklyScheduleResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường classId', required: true })
  classId!: string;

  @ApiProperty({ description: 'Trường weekday', required: true })
  weekday!: number;

  @ApiProperty({ description: 'Trường startTime', required: true })
  startTime!: string;

  @ApiProperty({ description: 'Trường endTime', required: true })
  endTime!: string;
}

export class ClassWeeklyScheduleListResponseDto extends PaginationResponseDto<ClassWeeklyScheduleResponseDto> {
  @ApiProperty({
    description: 'Danh sách Lịch học hàng tuần',
    type: [ClassWeeklyScheduleResponseDto],
  })
  declare data: ClassWeeklyScheduleResponseDto[];
}
