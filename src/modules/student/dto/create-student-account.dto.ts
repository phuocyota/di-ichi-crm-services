import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty } from 'class-validator';

export class CreateStudentAccountDto {
  @ApiProperty({
    description: 'Email để tạo tài khoản đăng nhập cho học viên',
    example: 'student@example.com',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @IsNotEmpty()
  email!: string;
}
export class StudentAccountResponseDto {
  @ApiProperty() studentId!: string;
  @ApiProperty() accountId!: string;
  @ApiProperty() email!: string;
  @ApiProperty({ enum: ['STUDENT'] }) userType!: string;
}
