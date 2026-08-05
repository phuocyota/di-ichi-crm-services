import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';
import { HomeworkSubmissionStatus } from '../homework-submission.enum';

export class HomeworkSubmissionResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường homeworkId', required: true })
  homeworkId!: string;

  @ApiProperty({ description: 'Trường studentId', required: true })
  studentId!: string;

  @ApiProperty({
    description: 'Trường status',
    required: true,
    enum: HomeworkSubmissionStatus,
  })
  status!: HomeworkSubmissionStatus;

  @ApiProperty({ description: 'Trường submittedAt', required: false })
  submittedAt?: string | null;

  @ApiProperty({ description: 'Trường score', required: false })
  score?: number | null;

  @ApiProperty({ description: 'Trường maxScore', required: false })
  maxScore?: number | null;

  @ApiProperty({ description: 'Trường note', required: false })
  note?: string | null;

  @ApiProperty({ description: 'Trường markedBy', required: false })
  markedBy?: string | null;
}

export class HomeworkSubmissionListResponseDto extends PaginationResponseDto<HomeworkSubmissionResponseDto> {
  @ApiProperty({
    description: 'Danh sách Bài nộp',
    type: [HomeworkSubmissionResponseDto],
  })
  declare data: HomeworkSubmissionResponseDto[];
}
