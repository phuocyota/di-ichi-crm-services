import { IsByteLength, IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
export class ChangeStudentPasswordDto {
  @ApiProperty({ description: 'Mật khẩu hiện tại', writeOnly: true })
  @IsString() @IsNotEmpty() @IsByteLength(1, 72) currentPassword!: string;
  @ApiProperty({ description: 'Mật khẩu mới từ 8 đến 72 byte', writeOnly: true, minLength: 8, maxLength: 72 })
  @IsString() @IsByteLength(8, 72) newPassword!: string;
}
