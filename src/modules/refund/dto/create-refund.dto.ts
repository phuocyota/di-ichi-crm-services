import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateRefundDto {
  @ApiProperty({ description: 'Trường transactionId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  transactionId!: string;

  @ApiProperty({ description: 'Trường paymentId', required: false })
  @Validator.IsOptional()
  @Validator.IsUUID()
  paymentId?: string;

  @ApiProperty({ description: 'Trường amount', required: true })
  @Transformer.Type(() => Number)
  @Validator.IsNumber()
  @Validator.Min(0)
  @Validator.IsNotEmpty()
  amount!: number;

  @ApiProperty({ description: 'Trường method', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  method!: string;

  @ApiProperty({ description: 'Trường reason', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  reason!: string;

  @ApiProperty({ description: 'Trường status', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  status!: string;
}

export class UpdateRefundDto extends PartialType(CreateRefundDto, {
  skipNullProperties: false,
}) {}
