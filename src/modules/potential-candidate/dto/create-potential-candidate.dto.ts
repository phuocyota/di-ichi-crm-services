import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import * as Validator from 'class-validator';

export const GENDERS = ['Nam', 'Nữ', 'Khác'] as const;
export const PRIMARY_GUARDIANS = ['father', 'mother', 'other'] as const;

export class CreatePotentialCandidateDto {
  @ApiProperty({
    description: 'User ID của Sale phụ trách; admin có thể để trống',
    required: false,
    nullable: true,
  })
  @Validator.IsOptional()
  @Validator.IsUUID()
  assignedSaleUserId?: string | null;

  @ApiProperty({ example: 'Nguyễn Minh Anh', maxLength: 150 })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  @Validator.MaxLength(150)
  name!: string;

  @ApiProperty({ enum: GENDERS, example: 'Nữ' })
  @Validator.IsIn(GENDERS)
  gender!: (typeof GENDERS)[number];

  @ApiPropertyOptional({ example: '2012-05-18' })
  @Validator.IsOptional()
  @Validator.IsDateString({ strict: true })
  @Validator.Matches(/^\d{4}-\d{2}-\d{2}$/)
  birthDate?: string;

  @ApiPropertyOptional({ minimum: 1900, example: 2012 })
  @Validator.IsOptional()
  @Validator.IsInt()
  @Validator.Min(1900)
  @Validator.Max(new Date().getFullYear())
  birthYear?: number;

  @ApiPropertyOptional({ description: 'Số điện thoại của học viên' })
  @Validator.IsOptional()
  @Validator.IsString()
  @Validator.MaxLength(30)
  phone?: string;

  @ApiPropertyOptional()
  @Validator.IsOptional()
  @Validator.IsEmail()
  @Validator.MaxLength(255)
  email?: string;

  @ApiPropertyOptional({ maxLength: 255 })
  @Validator.IsOptional()
  @Validator.IsString()
  @Validator.MaxLength(255)
  school?: string;

  @ApiPropertyOptional({ maxLength: 50 })
  @Validator.IsOptional()
  @Validator.IsString()
  @Validator.MaxLength(50)
  className?: string;

  @ApiPropertyOptional()
  @Validator.IsOptional()
  @Validator.IsString()
  address?: string;

  @ApiPropertyOptional()
  @Validator.IsOptional()
  @Validator.IsString()
  @Validator.MaxLength(150)
  fatherName?: string;

  @ApiPropertyOptional()
  @Validator.IsOptional()
  @Validator.IsString()
  @Validator.MaxLength(30)
  fatherPhone?: string;

  @ApiPropertyOptional()
  @Validator.IsOptional()
  @Validator.IsString()
  @Validator.MaxLength(150)
  motherName?: string;

  @ApiPropertyOptional()
  @Validator.IsOptional()
  @Validator.IsString()
  @Validator.MaxLength(30)
  motherPhone?: string;

  @ApiPropertyOptional({ description: 'Họ tên người giám hộ khác' })
  @Validator.IsOptional()
  @Validator.IsString()
  @Validator.MaxLength(150)
  parentInfo?: string;

  @ApiPropertyOptional({ description: 'Số điện thoại người giám hộ khác' })
  @Validator.IsOptional()
  @Validator.IsString()
  @Validator.MaxLength(30)
  parentPhone?: string;

  @ApiPropertyOptional({ enum: PRIMARY_GUARDIANS })
  @Validator.IsOptional()
  @Validator.IsIn(PRIMARY_GUARDIANS)
  primaryGuardian?: (typeof PRIMARY_GUARDIANS)[number];

  @ApiPropertyOptional()
  @Validator.IsOptional()
  @Validator.IsString()
  note?: string;
}
