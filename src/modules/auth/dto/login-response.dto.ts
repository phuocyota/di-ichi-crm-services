import { ApiProperty } from '@nestjs/swagger';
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
}
