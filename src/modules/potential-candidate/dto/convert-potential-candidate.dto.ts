import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsEmail, IsUUID } from 'class-validator';

/** Chuyển lead thành học viên: xếp vào lớp (lịch học) và tạo tài khoản học sinh. */
export class ConvertPotentialCandidateDto {
  @ApiProperty({ description: 'Lớp học xếp cho học viên', format: 'uuid' })
  @IsUUID()
  classId!: string;

  @ApiProperty({ description: 'Ngày nhập học', example: '2026-12-21' })
  @IsDateString({ strict: true })
  enrolledAt!: string;

  @ApiProperty({
    description: 'Email đăng nhập của học sinh (mật khẩu ban đầu 123456)',
  })
  @IsEmail()
  email!: string;
}
