import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class CourseResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường code', required: true })
  code!: string;

  @ApiProperty({ description: 'Trường name', required: true })
  name!: string;

  @ApiProperty({ description: 'Trường level', required: false })
  level?: string | null;

  @ApiProperty({ description: 'Trường defaultTuitionFee', required: true })
  defaultTuitionFee!: number | null;

  @ApiProperty({ required: false, nullable: true })
  ageRange?: string | null;

  @ApiProperty({ required: false, nullable: true })
  duration?: string | null;

  @ApiProperty({ required: false, nullable: true })
  outputCertificate?: string | null;

  @ApiProperty({ required: false, nullable: true })
  orientation?: string | null;

  @ApiProperty({ description: 'Trường status', required: true })
  status!: string;
}

export class CourseListResponseDto extends PaginationResponseDto<CourseResponseDto> {
  @ApiProperty({ description: 'Danh sách Khóa học', type: [CourseResponseDto] })
  declare data: CourseResponseDto[];
}
