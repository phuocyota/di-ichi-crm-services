import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';
import { MessageDeliveryStatus } from '../message-recipient.enum';

export class GetMessageRecipientDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường messageJobId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  messageJobId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường recipientType' })
  @Validator.IsOptional()
  @Validator.IsString()
  recipientType?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường recipientId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  recipientId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường deliveryStatus' })
  @Validator.IsOptional()
  @Validator.IsEnum(MessageDeliveryStatus)
  deliveryStatus?: MessageDeliveryStatus;

  @ApiPropertyOptional({ description: 'Lọc theo trường deliveredAt' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  deliveredAt?: string;
}
