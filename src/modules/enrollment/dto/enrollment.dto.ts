import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class EnrollmentResponseDto extends BaseDto {
  @ApiProperty({
    required: false,
    nullable: true,
    description: 'Hạn học riêng của ghi danh',
  })
  expiresAt?: string | null;

  @ApiProperty({ description: 'Trường studentId', required: true })
  studentId!: string;

  @ApiProperty({ description: 'Trường classId', required: true })
  classId!: string;

  @ApiProperty({ description: 'Trường enrolledAt', required: true })
  enrolledAt!: string;

  @ApiProperty({ description: 'Trường endedAt', required: false })
  endedAt?: string | null;

  @ApiProperty({ description: 'Trường status', required: true })
  status!: string;

  @ApiProperty({ description: 'Trường reason', required: false })
  reason?: string | null;

  @ApiProperty({ description: 'Trường isCurrent', required: true })
  isCurrent!: boolean;
}

export class EnrollmentListResponseDto extends PaginationResponseDto<EnrollmentResponseDto> {
  @ApiProperty({
    description: 'Danh sách Ghi danh',
    type: [EnrollmentResponseDto],
  })
  declare data: EnrollmentResponseDto[];
}
