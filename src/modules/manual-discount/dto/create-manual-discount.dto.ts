import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateManualDiscountDto {
  @ApiProperty({ description: 'Trường transactionId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  transactionId!: string;

  @ApiProperty({ description: 'Trường amount', required: true })
  @Transformer.Type(() => Number)
  @Validator.IsNumber()
  @Validator.Min(0)
  @Validator.IsNotEmpty()
  amount!: number;

  @ApiProperty({ description: 'Trường reason', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  reason!: string;

  @ApiProperty({ description: 'Trường approvedBy', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  approvedBy!: string;
}

export class UpdateManualDiscountDto extends PartialType(
  CreateManualDiscountDto,
  { skipNullProperties: false },
) {}
