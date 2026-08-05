import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';
import { HomeworkStatus } from '../homework.enum';

export class HomeworkResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường classId', required: true })
  classId!: string;

  @ApiProperty({ description: 'Trường scheduleId', required: false })
  scheduleId?: string | null;

  @ApiProperty({ description: 'Trường title', required: true })
  title!: string;

  @ApiProperty({ description: 'Trường deadline', required: true })
  deadline!: string;

  @ApiProperty({
    description: 'Trường status',
    required: true,
    enum: HomeworkStatus,
  })
  status!: HomeworkStatus;

  @ApiProperty({ description: 'Trường note', required: false })
  note?: string | null;
}

export class HomeworkListResponseDto extends PaginationResponseDto<HomeworkResponseDto> {
  @ApiProperty({
    description: 'Danh sách Bài tập',
    type: [HomeworkResponseDto],
  })
  declare data: HomeworkResponseDto[];
}
