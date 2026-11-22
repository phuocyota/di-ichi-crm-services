import { ApiProperty, OmitType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsByteLength,
  IsEmail,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { CreateStaffDto } from '../staff/dto/create-staff.dto';
import { UserStatus } from '../user-account/user-account.enum';

export class SettingsEmployeeDto extends OmitType(CreateStaffDto, [
  'deletedAt',
  'email',
] as const) {
  @ApiProperty({
    description:
      'Email bắt buộc, dùng để tạo tài khoản đăng nhập app nhân viên (Di-Ichi-Employee)',
    required: true,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() || undefined : value,
  )
  @IsNotEmpty({ message: 'Email là bắt buộc để tạo tài khoản đăng nhập.' })
  @IsEmail({}, { message: 'Email không hợp lệ.' })
  email!: string;
  @IsIn(['ADMIN', 'TEACHER', 'KINH_DOANH']) type!: string;
  @IsArray() @ArrayUnique() @IsUUID('all', { each: true }) roleIds!: string[];
  @IsEnum(UserStatus) accountStatus!: UserStatus;
  @IsOptional()
  @IsString()
  @MinLength(8)
  @IsByteLength(8, 72)
  password?: string;
}
export class SettingsRoleDto {
  @IsString() @Matches(/^[a-zA-Z0-9_-]{2,64}$/) code!: string;
  @IsString() @IsNotEmpty() @MaxLength(200) name!: string;
  @IsArray()
  @ArrayUnique()
  @IsUUID('all', { each: true })
  permissionIds!: string[];
}
export class SettingsPermissionsDto {
  @IsArray()
  @ArrayUnique()
  @IsUUID('all', { each: true })
  permissionIds!: string[];
}
export class SettingsRolesDto {
  @IsArray() @ArrayUnique() @IsUUID('all', { each: true }) roleIds!: string[];
}
export class SettingsLockDto {
  @IsBoolean() locked!: boolean;
}
export class SettingsPasswordDto {
  @IsString() @MinLength(8) @IsByteLength(8, 72) password!: string;
}
