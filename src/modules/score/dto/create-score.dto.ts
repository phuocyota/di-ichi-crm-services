import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateScoreDto {
  @ApiProperty({ description: 'Trường studentId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  studentId!: string;

  @ApiProperty({ description: 'Trường classId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  classId!: string;

  @ApiProperty({ description: 'Trường scheduleId', required: false })
  @Validator.IsOptional()
  @Validator.IsUUID()
  scheduleId?: string;

  @ApiProperty({ description: 'Trường teacherId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  teacherId!: string;

  @ApiProperty({ description: 'Trường title', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  title!: string;

  @ApiProperty({ description: 'Trường subject', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  subject!: string;

  @ApiProperty({ description: 'Trường scoreDate', required: true })
  @Validator.IsDateString()
  @Validator.IsNotEmpty()
  scoreDate!: string;

  @ApiProperty({ description: 'Trường score', required: true })
  @Transformer.Type(() => Number)
  @Validator.IsNumber()
  @Validator.Min(0)
  @Validator.IsNotEmpty()
  score!: number;

  @ApiProperty({ description: 'Trường maxScore', required: true })
  @Transformer.Type(() => Number)
  @Validator.IsNumber()
  @Validator.Min(0)
  @Validator.IsNotEmpty()
  maxScore!: number;

  @ApiProperty({ description: 'Trường rank', required: false })
  @Validator.IsOptional()
  @Transformer.Type(() => Number)
  @Validator.IsInt()
  @Validator.Min(0)
  rank?: number;

  @ApiProperty({ description: 'Trường note', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  note?: string;
}

export class UpdateScoreDto extends PartialType(CreateScoreDto, {
  skipNullProperties: false,
}) {}
