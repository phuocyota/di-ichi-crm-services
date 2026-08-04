import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class StudentCertificateResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường studentId', required: true })
  studentId!: string;

  @ApiProperty({ description: 'Trường courseId', required: true })
  courseId!: string;

  @ApiProperty({ description: 'Trường title', required: true })
  title!: string;

  @ApiProperty({ description: 'Trường issuedAt', required: false })
  issuedAt?: string | null;

  @ApiProperty({ description: 'Trường expectedAt', required: false })
  expectedAt?: string | null;

  @ApiProperty({ description: 'Trường status', required: true })
  status!: string;

  @ApiProperty({ description: 'Trường issuer', required: false })
  issuer?: string | null;

  @ApiProperty({ description: 'Trường score', required: false })
  score?: number | null;

  @ApiProperty({ description: 'Trường fileId', required: false })
  fileId?: string | null;

  @ApiProperty({ description: 'Trường note', required: false })
  note?: string | null;
}

export class StudentCertificateListResponseDto extends PaginationResponseDto<StudentCertificateResponseDto> {
  @ApiProperty({
    description: 'Danh sách Chứng chỉ học viên',
    type: [StudentCertificateResponseDto],
  })
  declare data: StudentCertificateResponseDto[];
}
