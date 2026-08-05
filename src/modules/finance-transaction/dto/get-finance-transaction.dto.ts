import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';
import { FinanceTransactionStatus } from '../finance-transaction.enum';

export class GetFinanceTransactionDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường code' })
  @Validator.IsOptional()
  @Validator.IsString()
  code?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường studentId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  studentId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường classId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  classId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường branchId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  branchId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường tuitionFee' })
  @Validator.IsOptional()
  @Transformer.Type(() => Number)
  @Validator.IsNumber()
  @Validator.Min(0)
  tuitionFee?: number;

  @ApiPropertyOptional({ description: 'Lọc theo trường promotionAmount' })
  @Validator.IsOptional()
  @Transformer.Type(() => Number)
  @Validator.IsNumber()
  @Validator.Min(0)
  promotionAmount?: number;

  @ApiPropertyOptional({ description: 'Lọc theo trường voucherAmount' })
  @Validator.IsOptional()
  @Transformer.Type(() => Number)
  @Validator.IsNumber()
  @Validator.Min(0)
  voucherAmount?: number;

  @ApiPropertyOptional({ description: 'Lọc theo trường discountAmount' })
  @Validator.IsOptional()
  @Transformer.Type(() => Number)
  @Validator.IsNumber()
  @Validator.Min(0)
  discountAmount?: number;

  @ApiPropertyOptional({ description: 'Lọc theo trường scholarshipAmount' })
  @Validator.IsOptional()
  @Transformer.Type(() => Number)
  @Validator.IsNumber()
  @Validator.Min(0)
  scholarshipAmount?: number;

  @ApiPropertyOptional({ description: 'Lọc theo trường payableAmount' })
  @Validator.IsOptional()
  @Transformer.Type(() => Number)
  @Validator.IsNumber()
  @Validator.Min(0)
  payableAmount?: number;

  @ApiPropertyOptional({ description: 'Lọc theo trường paidAmount' })
  @Validator.IsOptional()
  @Transformer.Type(() => Number)
  @Validator.IsNumber()
  @Validator.Min(0)
  paidAmount?: number;

  @ApiPropertyOptional({ description: 'Lọc theo trường refundedAmount' })
  @Validator.IsOptional()
  @Transformer.Type(() => Number)
  @Validator.IsNumber()
  @Validator.Min(0)
  refundedAmount?: number;

  @ApiPropertyOptional({ description: 'Lọc theo trường debtAmount' })
  @Validator.IsOptional()
  @Transformer.Type(() => Number)
  @Validator.IsNumber()
  @Validator.Min(0)
  debtAmount?: number;

  @ApiPropertyOptional({ description: 'Lọc theo trường status' })
  @Validator.IsOptional()
  @Validator.IsEnum(FinanceTransactionStatus)
  status?: FinanceTransactionStatus;

  @ApiPropertyOptional({ description: 'Lọc theo trường dueDate' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  dueDate?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường collectorId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  collectorId?: string;
}
