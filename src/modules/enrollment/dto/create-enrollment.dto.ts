import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateEnrollmentDto {
  @ApiProperty({ description: 'Trường studentId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  studentId!: string;

  @ApiProperty({ description: 'Trường classId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  classId!: string;

  @ApiProperty({ description: 'Trường enrolledAt', required: true })
  @Validator.IsDateString()
  @Validator.IsNotEmpty()
  enrolledAt!: string;

  @ApiProperty({ description: 'Trường endedAt', required: false })
  @Validator.IsOptional()
  @Validator.IsDateString()
  endedAt?: string;

  @ApiProperty({ description: 'Trường status', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  status!: string;

  @ApiProperty({ description: 'Trường reason', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  reason?: string;

  @ApiProperty({ description: 'Trường isCurrent', required: false })
  @Validator.ValidateIf(
    (_object: unknown, value: unknown) => value !== undefined,
  )
  @Transformer.Transform(({ value }: { value: unknown }): unknown =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @Validator.IsBoolean()
  isCurrent?: boolean;
}

export class UpdateEnrollmentDto extends PartialType(CreateEnrollmentDto, {
  skipNullProperties: false,
}) {}
