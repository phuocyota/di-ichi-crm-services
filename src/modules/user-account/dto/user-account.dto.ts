import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';
import { UserStatus } from '../user-account.enum';

export class UserAccountResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường staffId', required: false })
  staffId?: string | null;

  @ApiProperty({
    description: 'Học sinh liên kết với tài khoản',
    required: false,
  })
  studentId?: string | null;

  @ApiProperty({ description: 'Trường email', required: true })
  email!: string;

  @ApiProperty({
    description: 'Trường status',
    required: true,
    enum: UserStatus,
  })
  status!: UserStatus;

  @ApiProperty({ description: 'Trường lastLoginAt', required: false })
  lastLoginAt?: string | null;

  @ApiProperty({ description: 'Trường lockedAt', required: false })
  lockedAt?: string | null;
}

export class UserAccountListResponseDto extends PaginationResponseDto<UserAccountResponseDto> {
  @ApiProperty({
    description: 'Danh sách Tài khoản',
    type: [UserAccountResponseDto],
  })
  declare data: UserAccountResponseDto[];
}
