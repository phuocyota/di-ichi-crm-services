import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class StudentResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường code', required: true })
  code!: string;

  @ApiProperty({ description: 'Trường branchId', required: true })
  branchId!: string;

  @ApiProperty({ description: 'Trường name', required: true })
  name!: string;

  @ApiProperty({ description: 'Trường gender', required: false })
  gender?: string | null;

  @ApiProperty({ description: 'Trường birthDate', required: false })
  birthDate?: string | null;

  @ApiProperty({ description: 'Trường phone', required: false })
  phone?: string | null;

  @ApiProperty({ description: 'Trường email', required: false })
  email?: string | null;

  @ApiProperty({ description: 'Trường avatarUrl', required: false })
  avatarUrl?: string | null;

  @ApiProperty({ description: 'Trường status', required: true })
  status!: string;

  @ApiProperty({ description: 'Trường enrollmentDate', required: false })
  enrollmentDate?: string | null;

  @ApiProperty({ description: 'Trường note', required: false })
  note?: string | null;

  @ApiProperty({ description: 'Trường deletedAt', required: false })
  deletedAt?: string | null;
}

export class StudentListResponseDto extends PaginationResponseDto<StudentResponseDto> {
  @ApiProperty({
    description: 'Danh sách Học viên',
    type: [StudentResponseDto],
  })
  declare data: StudentResponseDto[];
}
