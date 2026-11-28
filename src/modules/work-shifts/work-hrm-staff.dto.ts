import { ApiProperty, ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import {
  IsDateString,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { Trim } from './create-work-employee.dto';

/** Hồ sơ giáo viên tạo trên HRM: mã, họ tên, email đăng nhập app giáo viên, SĐT, chuyên môn. */
export class CreateWorkTeacherDto {
  @ApiProperty({ example: 'GV001' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  code!: string;

  @ApiProperty({ example: 'Nguyễn Văn An' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name!: string;

  @ApiProperty({ description: 'Email đăng nhập ứng dụng Giáo viên' })
  @Trim()
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiPropertyOptional()
  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @ApiPropertyOptional({ description: 'Chuyên môn (specialty)' })
  @IsOptional()
  @IsUUID()
  specialtyId?: string;
}

export class UpdateWorkTeacherDto extends OmitType(CreateWorkTeacherDto, [
  'email',
] as const) {
  @ApiPropertyOptional({ description: 'Email đăng nhập mới nếu thay đổi' })
  @Trim()
  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  email?: string;
}

/** Khoảng ngày (giờ Việt Nam, gồm cả hai đầu) để xem lịch học; tối đa 42 ngày. */
export class WorkClassScheduleQueryDto {
  @ApiProperty({ example: '2026-11-23' })
  @IsDateString({ strict: true })
  from!: string;

  @ApiProperty({ example: '2026-11-29' })
  @IsDateString({ strict: true })
  to!: string;

  @ApiPropertyOptional({ description: 'Lọc theo giáo viên' })
  @IsOptional()
  @IsUUID()
  teacherId?: string;
}
