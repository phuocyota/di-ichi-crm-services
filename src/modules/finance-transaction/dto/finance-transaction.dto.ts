import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';
import { FinanceTransactionStatus } from '../finance-transaction.enum';

export class FinanceTransactionResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường code', required: true })
  code!: string;

  @ApiProperty({ description: 'Trường studentId', required: true })
  studentId!: string;

  @ApiProperty({ description: 'Trường classId', required: true })
  classId!: string;

  @ApiProperty({ description: 'Trường branchId', required: true })
  branchId!: string;

  @ApiProperty({ description: 'Trường tuitionFee', required: true })
  tuitionFee!: number;

  @ApiProperty({ description: 'Trường promotionAmount', required: true })
  promotionAmount!: number;

  @ApiProperty({ description: 'Trường voucherAmount', required: true })
  voucherAmount!: number;

  @ApiProperty({ description: 'Trường discountAmount', required: true })
  discountAmount!: number;

  @ApiProperty({ description: 'Trường scholarshipAmount', required: true })
  scholarshipAmount!: number;

  @ApiProperty({ description: 'Trường payableAmount', required: true })
  payableAmount!: number;

  @ApiProperty({ description: 'Trường paidAmount', required: true })
  paidAmount!: number;

  @ApiProperty({ description: 'Trường refundedAmount', required: true })
  refundedAmount!: number;

  @ApiProperty({ description: 'Trường debtAmount', required: true })
  debtAmount!: number;

  @ApiProperty({
    description: 'Trường status',
    required: true,
    enum: FinanceTransactionStatus,
  })
  status!: FinanceTransactionStatus;

  @ApiProperty({ description: 'Trường dueDate', required: true })
  dueDate!: string;

  @ApiProperty({ description: 'Trường collectorId', required: false })
  collectorId?: string | null;

  @ApiProperty({ description: 'Trường note', required: false })
  note?: string | null;
}

export class FinanceTransactionListResponseDto extends PaginationResponseDto<FinanceTransactionResponseDto> {
  @ApiProperty({
    description: 'Danh sách Khoản phải thu',
    type: [FinanceTransactionResponseDto],
  })
  declare data: FinanceTransactionResponseDto[];
}
