import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class ClassResponseDto extends BaseDto {
  @ApiProperty({
    required: false,
    nullable: true,
    type: Object,
    description: 'Lịch dự kiến, chưa phân công giáo viên',
  })
  plannedSchedule?: import('../class-schedule-plan').ClassSchedulePlan | null;
  @ApiProperty({ description: 'Trường code', required: true })
  code!: string;

  @ApiProperty({ description: 'Trường courseId', required: true })
  courseId!: string;

  @ApiProperty({ description: 'Trường name', required: true })
  name!: string;

  @ApiProperty({ description: 'Trường maxSize', required: true })
  maxSize!: number;

  @ApiProperty({ description: 'Trường startDate', required: true })
  startDate!: string;

  @ApiProperty({ description: 'Trường endDate', required: true })
  endDate!: string;

  @ApiProperty({ description: 'Trường status', required: true })
  status!: string;

  @ApiProperty({ description: 'Trường note', required: false })
  note?: string | null;

  @ApiProperty({ description: 'Trường deletedAt', required: false })
  deletedAt?: string | null;
}

export class ClassListResponseDto extends PaginationResponseDto<ClassResponseDto> {
  @ApiProperty({ description: 'Danh sách Lớp học', type: [ClassResponseDto] })
  declare data: ClassResponseDto[];
}
