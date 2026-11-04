import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { StudentStatus } from 'src/common/enum/student-status.enum';

export class CreateStudentDto {
  @ApiProperty({
    description: 'User ID của Sale phụ trách; admin có thể để trống',
    required: false,
    nullable: true,
  })
  @Validator.IsOptional()
  @Validator.IsUUID()
  assignedSaleUserId?: string | null;

  @ApiProperty({ description: 'Trường code', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  code!: string;

  @ApiProperty({ description: 'Trường branchId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  branchId!: string;

  @ApiProperty({ description: 'Trường name', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  name!: string;

  @ApiProperty({ description: 'Trường gender', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  gender?: string;

  @ApiProperty({ description: 'Trường birthDate', required: false })
  @Validator.IsOptional()
  @Validator.IsDateString()
  birthDate?: string;

  @ApiProperty({
    description: 'Ngày sinh được suy ra từ năm sinh',
    required: false,
  })
  @Validator.ValidateIf(
    (_object: unknown, value: unknown) => value !== undefined,
  )
  @Validator.IsBoolean()
  birthDateEstimated?: boolean;

  @ApiProperty({ description: 'Trường phone', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  phone?: string;

  @ApiProperty({
    description:
      'Bắt buộc nhập email để tạo tài khoản đăng nhập cho học viên. Email này được dùng làm tên đăng nhập.',
    required: true,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @Validator.IsEmail()
  @Validator.IsNotEmpty()
  email!: string;

  @ApiProperty({ description: 'Trường avatarUrl', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  avatarUrl?: string;

  @ApiProperty({ description: 'Trường đang học', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  school?: string;

  @ApiProperty({ description: 'Lớp đang học tại trường', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  className?: string;

  @ApiProperty({ description: 'Địa chỉ học viên', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  address?: string;

  @ApiProperty({
    description: 'Trường status',
    required: true,
    enum: StudentStatus,
  })
  @Validator.IsEnum(StudentStatus)
  @Validator.IsNotEmpty()
  status!: StudentStatus;

  @ApiProperty({ description: 'Trường enrollmentDate', required: false })
  @Validator.IsOptional()
  @Validator.IsDateString()
  enrollmentDate?: string;

  @ApiProperty({ description: 'Trường note', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  note?: string;

  @ApiProperty({ description: 'Trường deletedAt', required: false })
  @Validator.IsOptional()
  @Validator.IsDateString()
  deletedAt?: string;
}

export class UpdateStudentDto extends PartialType(CreateStudentDto, {
  skipNullProperties: false,
}) {}
