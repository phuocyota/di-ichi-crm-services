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

export class StaffLoginResponseDto extends LoginResponseDto {
  @ApiProperty()
  branchId!: string;

  @ApiProperty()
  fullName!: string;
}

export class StudentLoginResponseDto extends LoginResponseDto {
  @ApiProperty()
  fullName!: string;
}
