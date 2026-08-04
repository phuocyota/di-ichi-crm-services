import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class TransactionVoucherResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường transactionId', required: true })
  transactionId!: string;

  @ApiProperty({ description: 'Trường voucherId', required: true })
  voucherId!: string;

  @ApiProperty({ description: 'Trường appliedAmount', required: true })
  appliedAmount!: number;
}

export class TransactionVoucherListResponseDto extends PaginationResponseDto<TransactionVoucherResponseDto> {
  @ApiProperty({
    description: 'Danh sách Áp dụng voucher',
    type: [TransactionVoucherResponseDto],
  })
  declare data: TransactionVoucherResponseDto[];
}
