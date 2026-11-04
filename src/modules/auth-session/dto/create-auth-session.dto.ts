import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateAuthSessionDto {
  @ApiProperty({ description: 'Trường userId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  userId!: string;

  @ApiProperty({ description: 'Trường expiresAt', required: true })
  @Validator.IsDateString()
  @Validator.IsNotEmpty()
  expiresAt!: string;

  @ApiProperty({ description: 'Trường revokedAt', required: false })
  @Validator.IsOptional()
  @Validator.IsDateString()
  revokedAt?: string;

  @ApiProperty({ description: 'Trường ipAddress', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  ipAddress?: string;

  @ApiProperty({ description: 'Trường userAgent', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  userAgent?: string;

  @ApiProperty({
    description: 'Trường refreshToken',
    required: true,
    writeOnly: true,
  })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  refreshToken!: string;
}

export class UpdateAuthSessionDto extends PartialType(CreateAuthSessionDto, {
  skipNullProperties: false,
}) {}
