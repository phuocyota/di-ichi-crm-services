import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';
import { QrPaymentStatus } from '../qr-payment.enum';

export class CreateQrPaymentDto {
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

  @ApiProperty({ description: 'Trường qrContent', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  qrContent!: string;

  @ApiProperty({
    description: 'Trường status',
    required: true,
    enum: QrPaymentStatus,
  })
  @Validator.IsEnum(QrPaymentStatus)
  @Validator.IsNotEmpty()
  status!: QrPaymentStatus;

  @ApiProperty({ description: 'Trường expiresAt', required: true })
  @Validator.IsDateString()
  @Validator.IsNotEmpty()
  expiresAt!: string;

  @ApiProperty({ description: 'Trường externalReference', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  externalReference?: string;
}

export class UpdateQrPaymentDto extends PartialType(CreateQrPaymentDto, {
  skipNullProperties: false,
}) {}
