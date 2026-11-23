import { ApiProperty, ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import type { WorkEmployeeType } from './work-employee-type';

export const Trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );

export class CreateWorkEmployeeDto {
  @ApiProperty()
  @IsUUID()
  departmentId!: string;

  @ApiProperty({ example: 'NV001' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  code!: string;

  @ApiProperty({ example: 'Nguyễn Minh Anh' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name!: string;

  @ApiPropertyOptional({
    enum: ['cskh', 'sale'],
    deprecated: true,
    description: 'Giữ tương thích với client cũ; không dùng khi lưu hồ sơ.',
  })
  @IsOptional()
  @IsIn(['cskh', 'sale'])
  employeeType?: WorkEmployeeType;

  @ApiPropertyOptional()
  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @ApiProperty({ description: 'Email đăng nhập ứng dụng Nhân viên' })
  @Trim()
  @IsEmail()
  @MaxLength(254)
  email!: string;
}

export class UpdateWorkEmployeeDto extends OmitType(CreateWorkEmployeeDto, [
  'employeeType',
  'email',
] as const) {
  @ApiPropertyOptional({ description: 'Email đăng nhập mới nếu thay đổi' })
  @Trim()
  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  email?: string;
}
