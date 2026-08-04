import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class ClassStaffResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường classId', required: true })
  classId!: string;

  @ApiProperty({ description: 'Trường staffId', required: true })
  staffId!: string;

  @ApiProperty({
    description: 'Trường role',
    required: true,
    enum: ['teacher', 'assistant'],
  })
  role!: string;
}

export class ClassStaffListResponseDto extends PaginationResponseDto<ClassStaffResponseDto> {
  @ApiProperty({
    description: 'Danh sách Phân công nhân sự lớp',
    type: [ClassStaffResponseDto],
  })
  declare data: ClassStaffResponseDto[];
}
