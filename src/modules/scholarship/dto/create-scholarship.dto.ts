import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateScholarshipDto {
  @ApiProperty({ description: 'Trường code', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  code!: string;

  @ApiProperty({ description: 'Trường name', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  name!: string;

  @ApiProperty({
    description: 'Trường discountType',
    required: true,
    enum: ['fixed', 'percentage'],
  })
  @Validator.IsIn(['fixed', 'percentage'])
  @Validator.IsString()
  @Validator.IsNotEmpty()
  discountType!: string;

  @ApiProperty({ description: 'Trường discountValue', required: true })
  @Transformer.Type(() => Number)
  @Validator.IsNumber()
  @Validator.Min(0)
  @Validator.IsNotEmpty()
  discountValue!: number;

  @ApiProperty({ description: 'Trường validFrom', required: true })
  @Validator.IsDateString()
  @Validator.IsNotEmpty()
  validFrom!: string;

  @ApiProperty({ description: 'Trường validTo', required: true })
  @Validator.IsDateString()
  @Validator.IsNotEmpty()
  validTo!: string;

  @ApiProperty({ description: 'Trường status', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  status!: string;
}

export class UpdateScholarshipDto extends PartialType(CreateScholarshipDto, {
  skipNullProperties: false,
}) {}
