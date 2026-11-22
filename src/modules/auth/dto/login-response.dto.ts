import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserType } from 'src/common/enum/user-type.enum';

export class LoginResponseDto {
  @ApiProperty()
  accessToken!: string;

  @ApiProperty()
  userId!: string;

  @ApiProperty({ enum: UserType })
  userType!: UserType;

  @ApiProperty()
  deviceId!: string;

  @ApiPropertyOptional({ description: 'Chi nhánh gắn với tài khoản hiện tại' })
  branchId?: string;

  @ApiPropertyOptional({ enum: ['branch', 'system'] })
  adminScope?: 'branch' | 'system';
}

export class StaffLoginResponseDto extends LoginResponseDto {
  @ApiPropertyOptional({
    description:
      'Chi nhánh của nhân sự; không có với tài khoản SUPER_HRM (phân lịch mọi chi nhánh)',
  })
  declare branchId?: string;

  @ApiProperty()
  fullName!: string;
}

export class StudentLoginResponseDto extends LoginResponseDto {
  @ApiProperty()
  fullName!: string;
}
