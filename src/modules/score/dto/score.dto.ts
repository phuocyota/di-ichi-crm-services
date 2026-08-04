import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class ScoreResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường studentId', required: true })
  studentId!: string;

  @ApiProperty({ description: 'Trường classId', required: true })
  classId!: string;

  @ApiProperty({ description: 'Trường scheduleId', required: false })
  scheduleId?: string | null;

  @ApiProperty({ description: 'Trường teacherId', required: true })
  teacherId!: string;

  @ApiProperty({ description: 'Trường title', required: true })
  title!: string;

  @ApiProperty({ description: 'Trường subject', required: true })
  subject!: string;

  @ApiProperty({ description: 'Trường scoreDate', required: true })
  scoreDate!: string;

  @ApiProperty({ description: 'Trường score', required: true })
  score!: number;

  @ApiProperty({ description: 'Trường maxScore', required: true })
  maxScore!: number;

  @ApiProperty({ description: 'Trường rank', required: false })
  rank?: number | null;

  @ApiProperty({ description: 'Trường note', required: false })
  note?: string | null;
}

export class ScoreListResponseDto extends PaginationResponseDto<ScoreResponseDto> {
  @ApiProperty({ description: 'Danh sách Điểm số', type: [ScoreResponseDto] })
  declare data: ScoreResponseDto[];
}
