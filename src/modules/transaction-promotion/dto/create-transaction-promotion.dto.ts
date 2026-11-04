import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateTransactionPromotionDto {
  @ApiProperty({ description: 'Trường transactionId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  transactionId!: string;

  @ApiProperty({ description: 'Trường promotionId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  promotionId!: string;

  @ApiProperty({ description: 'Trường appliedAmount', required: true })
  @Transformer.Type(() => Number)
  @Validator.IsNumber()
  @Validator.Min(0)
  @Validator.IsNotEmpty()
  appliedAmount!: number;
}

export class UpdateTransactionPromotionDto extends PartialType(
  CreateTransactionPromotionDto,
  { skipNullProperties: false },
) {}
