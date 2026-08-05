import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';
import { QrPaymentStatus } from '../qr-payment.enum';

export class QrPaymentResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường transactionId', required: true })
  transactionId!: string;

  @ApiProperty({ description: 'Trường amount', required: true })
  amount!: number;

  @ApiProperty({ description: 'Trường qrContent', required: true })
  qrContent!: string;

  @ApiProperty({
    description: 'Trường status',
    required: true,
    enum: QrPaymentStatus,
  })
  status!: QrPaymentStatus;

  @ApiProperty({ description: 'Trường expiresAt', required: true })
  expiresAt!: string;

  @ApiProperty({ description: 'Trường externalReference', required: false })
  externalReference?: string | null;
}

export class QrPaymentListResponseDto extends PaginationResponseDto<QrPaymentResponseDto> {
  @ApiProperty({
    description: 'Danh sách Thanh toán QR',
    type: [QrPaymentResponseDto],
  })
  declare data: QrPaymentResponseDto[];
}
