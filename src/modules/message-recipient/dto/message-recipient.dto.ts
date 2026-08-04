import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class MessageRecipientResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường messageJobId', required: true })
  messageJobId!: string;

  @ApiProperty({ description: 'Trường recipientType', required: true })
  recipientType!: string;

  @ApiProperty({ description: 'Trường recipientId', required: true })
  recipientId!: string;

  @ApiProperty({
    description: 'Trường deliveryStatus',
    required: true,
    enum: ['queued', 'sent', 'delivered', 'failed'],
  })
  deliveryStatus!: string;

  @ApiProperty({ description: 'Trường deliveredAt', required: false })
  deliveredAt?: string | null;

  @ApiProperty({ description: 'Trường errorMessage', required: false })
  errorMessage?: string | null;
}

export class MessageRecipientListResponseDto extends PaginationResponseDto<MessageRecipientResponseDto> {
  @ApiProperty({
    description: 'Danh sách Người nhận tin',
    type: [MessageRecipientResponseDto],
  })
  declare data: MessageRecipientResponseDto[];
}
