import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class AuthSessionResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường userId', required: true })
  userId!: string;

  @ApiProperty({ description: 'Trường expiresAt', required: true })
  expiresAt!: string;

  @ApiProperty({ description: 'Trường revokedAt', required: false })
  revokedAt?: string | null;

  @ApiProperty({ description: 'Trường ipAddress', required: false })
  ipAddress?: string | null;

  @ApiProperty({ description: 'Trường userAgent', required: false })
  userAgent?: string | null;
}

export class AuthSessionListResponseDto extends PaginationResponseDto<AuthSessionResponseDto> {
  @ApiProperty({
    description: 'Danh sách Phiên đăng nhập',
    type: [AuthSessionResponseDto],
  })
  declare data: AuthSessionResponseDto[];
}
