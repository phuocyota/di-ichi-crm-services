import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';
import { MessageDeliveryStatus } from '../message-recipient.enum';

export class CreateMessageRecipientDto {
  @ApiProperty({ description: 'Trường messageJobId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  messageJobId!: string;

  @ApiProperty({ description: 'Trường recipientType', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  recipientType!: string;

  @ApiProperty({ description: 'Trường recipientId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  recipientId!: string;

  @ApiProperty({
    description: 'Trường deliveryStatus',
    required: true,
    enum: MessageDeliveryStatus,
  })
  @Validator.IsEnum(MessageDeliveryStatus)
  @Validator.IsNotEmpty()
  deliveryStatus!: MessageDeliveryStatus;

  @ApiProperty({ description: 'Trường deliveredAt', required: false })
  @Validator.IsOptional()
  @Validator.IsDateString()
  deliveredAt?: string;

  @ApiProperty({ description: 'Trường errorMessage', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  errorMessage?: string;
}

export class UpdateMessageRecipientDto extends PartialType(
  CreateMessageRecipientDto,
  { skipNullProperties: false },
) {}
