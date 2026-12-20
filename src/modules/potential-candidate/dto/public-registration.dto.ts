import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import * as Validator from 'class-validator';

/** Phiếu đăng ký phụ huynh tự điền trên trang công khai. */
export class CreatePublicRegistrationDto {
  @ApiProperty({ description: 'Cơ sở phụ huynh chọn' })
  @Validator.IsUUID()
  branchId!: string;

  @ApiProperty({ example: 'Nguyễn Minh Anh', maxLength: 150 })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  @Validator.MaxLength(150)
  studentName!: string;

  @ApiPropertyOptional({ example: '2015-05-18' })
  @Validator.IsOptional()
  @Validator.IsDateString({ strict: true })
  @Validator.Matches(/^\d{4}-\d{2}-\d{2}$/)
  birthDate?: string;

  @ApiProperty({ example: 'Nguyễn Văn A', maxLength: 150 })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  @Validator.MaxLength(150)
  parentName!: string;

  @ApiProperty({ example: '0912345678' })
  @Validator.IsString()
  @Validator.Matches(/^(\+84|0)[0-9]{9,10}$/, {
    message: 'Số điện thoại không hợp lệ',
  })
  phone!: string;

  @ApiPropertyOptional()
  @Validator.IsOptional()
  @Validator.IsEmail({}, { message: 'Email không hợp lệ' })
  @Validator.MaxLength(255)
  email?: string;

  @ApiPropertyOptional({ maxLength: 255 })
  @Validator.IsOptional()
  @Validator.IsString()
  @Validator.MaxLength(255)
  school?: string;

  @ApiPropertyOptional({ example: 'Lớp 3', maxLength: 50 })
  @Validator.IsOptional()
  @Validator.IsString()
  @Validator.MaxLength(50)
  grade?: string;

  @ApiPropertyOptional({ type: [String], description: 'Chương trình quan tâm' })
  @Validator.IsOptional()
  @Validator.IsArray()
  @Validator.ArrayMaxSize(10)
  @Validator.IsString({ each: true })
  @Validator.MaxLength(100, { each: true })
  programs?: string[];

  @ApiPropertyOptional({ maxLength: 1000 })
  @Validator.IsOptional()
  @Validator.IsString()
  @Validator.MaxLength(1000)
  message?: string;

  /** Ô ẩn chống bot: người thật để trống. */
  @ApiPropertyOptional({ description: 'Để trống' })
  @Validator.IsOptional()
  @Validator.IsString()
  @Validator.MaxLength(200)
  website?: string;
}
