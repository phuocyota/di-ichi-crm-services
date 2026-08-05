import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';
import { ReceiptStatus } from '../receipt.enum';

export class ReceiptResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường code', required: true })
  code!: string;

  @ApiProperty({ description: 'Trường paymentId', required: true })
  paymentId!: string;

  @ApiProperty({ description: 'Trường transactionId', required: true })
  transactionId!: string;

  @ApiProperty({
    description: 'Trường status',
    required: true,
    enum: ReceiptStatus,
  })
  status!: ReceiptStatus;

  @ApiProperty({ description: 'Trường issuedAt', required: true })
  issuedAt!: string;

  @ApiProperty({ description: 'Trường issuedBy', required: true })
  issuedBy!: string;

  @ApiProperty({ description: 'Trường cancelledAt', required: false })
  cancelledAt?: string | null;

  @ApiProperty({ description: 'Trường cancelledBy', required: false })
  cancelledBy?: string | null;

  @ApiProperty({ description: 'Trường cancelReason', required: false })
  cancelReason?: string | null;
}

export class ReceiptListResponseDto extends PaginationResponseDto<ReceiptResponseDto> {
  @ApiProperty({
    description: 'Danh sách Phiếu thu',
    type: [ReceiptResponseDto],
  })
  declare data: ReceiptResponseDto[];
}
