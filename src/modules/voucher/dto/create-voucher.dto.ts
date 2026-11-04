import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateVoucherDto {
  @ApiProperty({ description: 'Trường code', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  code!: string;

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

  @ApiProperty({ description: 'Trường usageLimit', required: true })
  @Transformer.Type(() => Number)
  @Validator.IsInt()
  @Validator.Min(0)
  @Validator.IsNotEmpty()
  usageLimit!: number;

  @ApiProperty({ description: 'Trường status', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  status!: string;
}

export class UpdateVoucherDto extends PartialType(CreateVoucherDto, {
  skipNullProperties: false,
}) {}
