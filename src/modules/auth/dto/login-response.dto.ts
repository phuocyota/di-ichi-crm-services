import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserType } from 'src/common/enum/user-type.enum';
import { UserStatus } from 'src/modules/user-account/user-account.enum';

export class LoginUserDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  email!: string;

  @ApiPropertyOptional({ nullable: true })
  staffId?: string | null;

  @ApiProperty({ enum: UserStatus })
  status!: UserStatus;

  @ApiProperty({ enum: UserType })
  userType!: UserType;

  @ApiProperty({ type: [String] })
  roles!: string[];
}

export class LoginResponseDto {
  @ApiProperty({ example: 'Bearer' })
  tokenType!: string;

  @ApiProperty()
  accessToken!: string;

  @ApiProperty()
  refreshToken!: string;

  @ApiProperty({ example: '15m' })
  accessTokenExpiresIn!: string;

  @ApiProperty({ format: 'date-time' })
  refreshTokenExpiresAt!: string;

  @ApiProperty({ type: LoginUserDto })
  user!: LoginUserDto;
}
