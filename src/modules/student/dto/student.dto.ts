import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';
import { StudentStatus } from 'src/common/enum/student-status.enum';

export class StudentResponseDto extends BaseDto {
  @ApiProperty({
    description:
      'Có user đăng nhập liên kết hay chưa (trả ở API danh sách/chi tiết)',
    required: false,
  })
  hasAccount?: boolean;
  @ApiProperty({ required: false, nullable: true }) accountId?: string | null;
  @ApiProperty({ required: false, nullable: true }) loginEmail?: string | null;
  @ApiProperty({
    required: false,
    nullable: true,
    description: 'User ID của Sale phụ trách, độc lập với người tạo',
  })
  assignedSaleUserId?: string | null;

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

  @ApiProperty({ description: 'Ngày sinh được suy ra từ năm sinh' })
  birthDateEstimated!: boolean;

  @ApiProperty({ description: 'Trường phone', required: false })
  phone?: string | null;

  @ApiProperty({ description: 'Trường email', required: false })
  email?: string | null;

  @ApiProperty({ description: 'Trường avatarUrl', required: false })
  avatarUrl?: string | null;

  @ApiProperty({ description: 'Trường đang học', required: false })
  school?: string | null;

  @ApiProperty({ description: 'Lớp đang học tại trường', required: false })
  className?: string | null;

  @ApiProperty({ description: 'Địa chỉ học viên', required: false })
  address?: string | null;

  @ApiProperty({
    description: 'Trường status',
    required: true,
    enum: StudentStatus,
  })
  status!: StudentStatus;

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
