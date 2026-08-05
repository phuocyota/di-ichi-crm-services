import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';
import { PaymentStatus } from '../payment.enum';

export class PaymentResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường transactionId', required: true })
  transactionId!: string;

  @ApiProperty({ description: 'Trường amount', required: true })
  amount!: number;

  @ApiProperty({
    description: 'Trường method',
    required: true,
    enum: ['qr', 'cash', 'transfer', 'card'],
  })
  method!: string;

  @ApiProperty({ description: 'Trường paidAt', required: true })
  paidAt!: string;

  @ApiProperty({ description: 'Trường externalReference', required: false })
  externalReference?: string | null;

  @ApiProperty({
    description: 'Trường status',
    required: true,
    enum: PaymentStatus,
  })
  status!: PaymentStatus;

  @ApiProperty({ description: 'Trường collectorId', required: false })
  collectorId?: string | null;

  @ApiProperty({ description: 'Trường note', required: false })
  note?: string | null;
}

export class PaymentListResponseDto extends PaginationResponseDto<PaymentResponseDto> {
  @ApiProperty({
    description: 'Danh sách Thanh toán',
    type: [PaymentResponseDto],
  })
  declare data: PaymentResponseDto[];
}
