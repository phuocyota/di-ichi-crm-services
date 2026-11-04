import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';
import { ReceiptStatus } from '../receipt.enum';

export class CreateReceiptDto {
  @ApiProperty({ description: 'Trường code', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  code!: string;

  @ApiProperty({ description: 'Trường paymentId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  paymentId!: string;

  @ApiProperty({ description: 'Trường transactionId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  transactionId!: string;

  @ApiProperty({
    description: 'Trường status',
    required: true,
    enum: ReceiptStatus,
  })
  @Validator.IsEnum(ReceiptStatus)
  @Validator.IsNotEmpty()
  status!: ReceiptStatus;

  @ApiProperty({ description: 'Trường issuedAt', required: true })
  @Validator.IsDateString()
  @Validator.IsNotEmpty()
  issuedAt!: string;

  @ApiProperty({ description: 'Trường issuedBy', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  issuedBy!: string;

  @ApiProperty({ description: 'Trường cancelledAt', required: false })
  @Validator.IsOptional()
  @Validator.IsDateString()
  cancelledAt?: string;

  @ApiProperty({ description: 'Trường cancelledBy', required: false })
  @Validator.IsOptional()
  @Validator.IsUUID()
  cancelledBy?: string;

  @ApiProperty({ description: 'Trường cancelReason', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  cancelReason?: string;
}

export class UpdateReceiptDto extends PartialType(CreateReceiptDto, {
  skipNullProperties: false,
}) {}
