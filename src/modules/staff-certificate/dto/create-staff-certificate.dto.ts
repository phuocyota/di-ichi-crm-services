import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateStaffCertificateDto {
  @ApiProperty({ description: 'Trường staffId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  staffId!: string;

  @ApiProperty({ description: 'Trường title', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  title!: string;

  @ApiProperty({ description: 'Trường issuer', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  issuer?: string;

  @ApiProperty({ description: 'Trường issuedAt', required: false })
  @Validator.IsOptional()
  @Validator.IsDateString()
  issuedAt?: string;

  @ApiProperty({ description: 'Trường expiresAt', required: false })
  @Validator.IsOptional()
  @Validator.IsDateString()
  expiresAt?: string;

  @ApiProperty({ description: 'Trường noExpiration', required: false })
  @Validator.ValidateIf(
    (_object: unknown, value: unknown) => value !== undefined,
  )
  @Transformer.Transform(({ value }: { value: unknown }): unknown =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @Validator.IsBoolean()
  noExpiration?: boolean;

  @ApiProperty({ description: 'Trường fileId', required: false })
  @Validator.IsOptional()
  @Validator.IsUUID()
  fileId?: string;

  @ApiProperty({ description: 'Trường note', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  note?: string;
}

export class UpdateStaffCertificateDto extends PartialType(
  CreateStaffCertificateDto,
  { skipNullProperties: false },
) {}
