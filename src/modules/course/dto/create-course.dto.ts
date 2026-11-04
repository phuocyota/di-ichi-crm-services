import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateCourseDto {
  @ApiProperty({ description: 'Trường code', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  code!: string;

  @ApiProperty({ description: 'Trường name', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  name!: string;

  @ApiProperty({ description: 'Trường level', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  level?: string;

  @ApiProperty({ required: false, nullable: true })
  @Validator.IsOptional()
  @Transformer.Type(() => Number)
  @Validator.IsNumber()
  @Validator.Min(0)
  @Validator.IsNotEmpty()
  defaultTuitionFee?: number | null;

  @ApiProperty({ required: false, nullable: true })
  @Validator.IsOptional()
  @Validator.IsString()
  ageRange?: string | null;

  @ApiProperty({ required: false, nullable: true })
  @Validator.IsOptional()
  @Validator.IsString()
  duration?: string | null;

  @ApiProperty({ required: false, nullable: true })
  @Validator.IsOptional()
  @Validator.IsString()
  outputCertificate?: string | null;

  @ApiProperty({ required: false, nullable: true })
  @Validator.IsOptional()
  @Validator.IsString()
  orientation?: string | null;

  @ApiProperty({ description: 'Trường status', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  status!: string;
}

export class UpdateCourseDto extends PartialType(CreateCourseDto, {
  skipNullProperties: false,
}) {}
