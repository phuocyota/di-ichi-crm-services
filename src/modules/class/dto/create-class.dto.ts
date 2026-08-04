import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateClassDto {
  @ApiProperty({ description: 'Trường code', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  code!: string;

  @ApiProperty({ description: 'Trường courseId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  courseId!: string;

  @ApiProperty({ description: 'Trường name', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  name!: string;

  @ApiProperty({ description: 'Trường maxSize', required: true })
  @Transformer.Type(() => Number)
  @Validator.IsInt()
  @Validator.Min(0)
  @Validator.IsNotEmpty()
  maxSize!: number;

  @ApiProperty({ description: 'Trường startDate', required: true })
  @Validator.IsDateString()
  @Validator.IsNotEmpty()
  startDate!: string;

  @ApiProperty({ description: 'Trường endDate', required: true })
  @Validator.IsDateString()
  @Validator.IsNotEmpty()
  endDate!: string;

  @ApiProperty({ description: 'Trường status', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  status!: string;

  @ApiProperty({ description: 'Trường note', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  note?: string;

  @ApiProperty({ description: 'Trường deletedAt', required: false })
  @Validator.IsOptional()
  @Validator.IsDateString()
  deletedAt?: string;
}

export class UpdateClassDto extends PartialType(CreateClassDto) {}
