import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';
import { UserStatus } from '../user-account.enum';
import { Transform } from 'class-transformer';

export class CreateUserAccountDto {
  @ApiProperty({ description: 'Trường staffId', required: false })
  @Validator.IsOptional()
  @Validator.IsUUID()
  staffId?: string;

  @ApiProperty({
    description: 'Học sinh liên kết với tài khoản',
    required: false,
  })
  @Validator.IsOptional()
  @Validator.IsUUID()
  studentId?: string;

  @ApiProperty({ description: 'Trường email', required: true })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @Validator.IsEmail()
  @Validator.IsNotEmpty()
  email!: string;

  @ApiProperty({
    description: 'Trường status',
    required: true,
    enum: UserStatus,
  })
  @Validator.IsEnum(UserStatus)
  @Validator.IsNotEmpty()
  status!: UserStatus;

  @ApiProperty({ description: 'Trường lastLoginAt', required: false })
  @Validator.IsOptional()
  @Validator.IsDateString()
  lastLoginAt?: string;

  @ApiProperty({ description: 'Trường lockedAt', required: false })
  @Validator.IsOptional()
  @Validator.IsDateString()
  lockedAt?: string;

  @ApiProperty({
    description: 'Trường password',
    required: true,
    writeOnly: true,
  })
  @Validator.IsString()
  @Validator.MinLength(8)
  password!: string;
}

export class UpdateUserAccountDto extends PartialType(CreateUserAccountDto, {
  skipNullProperties: false,
}) {}
