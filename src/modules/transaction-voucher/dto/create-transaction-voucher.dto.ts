import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateTransactionVoucherDto {
  @ApiProperty({ description: 'Trường transactionId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  transactionId!: string;

  @ApiProperty({ description: 'Trường voucherId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  voucherId!: string;

  @ApiProperty({ description: 'Trường appliedAmount', required: true })
  @Transformer.Type(() => Number)
  @Validator.IsNumber()
  @Validator.Min(0)
  @Validator.IsNotEmpty()
  appliedAmount!: number;
}

export class UpdateTransactionVoucherDto extends PartialType(
  CreateTransactionVoucherDto,
  { skipNullProperties: false },
) {}
