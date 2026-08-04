import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreatePaymentDto {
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

  @ApiProperty({
    description: 'Trường method',
    required: true,
    enum: ['qr', 'cash', 'transfer', 'card'],
  })
  @Validator.IsIn(['qr', 'cash', 'transfer', 'card'])
  @Validator.IsString()
  @Validator.IsNotEmpty()
  method!: string;

  @ApiProperty({ description: 'Trường paidAt', required: true })
  @Validator.IsDateString()
  @Validator.IsNotEmpty()
  paidAt!: string;

  @ApiProperty({ description: 'Trường externalReference', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  externalReference?: string;

  @ApiProperty({
    description: 'Trường status',
    required: true,
    enum: ['pending', 'successful', 'cancelled', 'reversed'],
  })
  @Validator.IsIn(['pending', 'successful', 'cancelled', 'reversed'])
  @Validator.IsString()
  @Validator.IsNotEmpty()
  status!: string;

  @ApiProperty({ description: 'Trường collectorId', required: false })
  @Validator.IsOptional()
  @Validator.IsUUID()
  collectorId?: string;

  @ApiProperty({ description: 'Trường note', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  note?: string;
}

export class UpdatePaymentDto extends PartialType(CreatePaymentDto) {}
