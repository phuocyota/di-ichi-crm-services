import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateStudentCertificateDto {
  @ApiProperty({ description: 'Trường studentId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  studentId!: string;

  @ApiProperty({ description: 'Trường courseId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  courseId!: string;

  @ApiProperty({ description: 'Trường title', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  title!: string;

  @ApiProperty({ description: 'Trường issuedAt', required: false })
  @Validator.IsOptional()
  @Validator.IsDateString()
  issuedAt?: string;

  @ApiProperty({ description: 'Trường expectedAt', required: false })
  @Validator.IsOptional()
  @Validator.IsDateString()
  expectedAt?: string;

  @ApiProperty({ description: 'Trường status', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  status!: string;

  @ApiProperty({ description: 'Trường issuer', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  issuer?: string;

  @ApiProperty({ description: 'Trường score', required: false })
  @Validator.IsOptional()
  @Transformer.Type(() => Number)
  @Validator.IsNumber()
  @Validator.Min(0)
  score?: number;

  @ApiProperty({ description: 'Trường fileId', required: false })
  @Validator.IsOptional()
  @Validator.IsUUID()
  fileId?: string;

  @ApiProperty({ description: 'Trường note', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  note?: string;
}

export class UpdateStudentCertificateDto extends PartialType(
  CreateStudentCertificateDto,
  { skipNullProperties: false },
) {}
