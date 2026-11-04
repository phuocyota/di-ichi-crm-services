import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateStaffDto {
  @ApiProperty({ description: 'Trường code', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  code!: string;

  @ApiProperty({ description: 'Trường branchId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  branchId!: string;

  @ApiProperty({ description: 'Trường departmentId', required: false })
  @Validator.IsOptional()
  @Validator.IsUUID()
  departmentId?: string;

  @ApiProperty({ description: 'Trường positionId', required: false })
  @Validator.IsOptional()
  @Validator.IsUUID()
  positionId?: string;

  @ApiProperty({ description: 'Trường specialtyId', required: false })
  @Validator.IsOptional()
  @Validator.IsUUID()
  specialtyId?: string;

  @ApiProperty({ description: 'Trường name', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  name!: string;

  @ApiProperty({ description: 'Trường type', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  type!: string;

  @ApiProperty({ description: 'Trường phone', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  phone?: string;

  @ApiProperty({
    description:
      'Email bắt buộc khi tạo giáo viên (type=TEACHER). Tự động tạo tài khoản đăng nhập với mật khẩu ban đầu 123456.',
    required: false,
  })
  @Validator.IsOptional()
  @Validator.IsString()
  email?: string;

  @ApiProperty({ description: 'Trường status', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  status!: string;

  @ApiProperty({ description: 'Trường startDate', required: false })
  @Validator.IsOptional()
  @Validator.IsDateString()
  startDate?: string;

  @ApiProperty({ description: 'Trường birthDate', required: false })
  @Validator.IsOptional()
  @Validator.IsDateString()
  birthDate?: string;

  @ApiProperty({ description: 'Trường gender', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  gender?: string;

  @ApiProperty({ description: 'Trường citizenId', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  citizenId?: string;

  @ApiProperty({ description: 'Trường address', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  address?: string;

  @ApiProperty({ description: 'Trường major', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  major?: string;

  @ApiProperty({ description: 'Trường degree', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  degree?: string;

  @ApiProperty({ description: 'Trường experienceYears', required: false })
  @Validator.IsOptional()
  @Transformer.Type(() => Number)
  @Validator.IsInt()
  @Validator.Min(0)
  experienceYears?: number;

  @ApiProperty({ description: 'Trường languages', required: false })
  @Validator.IsOptional()
  @Validator.IsObject()
  languages?: Record<string, unknown>;

  @ApiProperty({ description: 'Trường skills', required: false })
  @Validator.IsOptional()
  @Validator.IsObject()
  skills?: Record<string, unknown>;

  @ApiProperty({ description: 'Trường deletedAt', required: false })
  @Validator.IsOptional()
  @Validator.IsDateString()
  deletedAt?: string;
}

export class UpdateStaffDto extends PartialType(CreateStaffDto, {
  skipNullProperties: false,
}) {}
