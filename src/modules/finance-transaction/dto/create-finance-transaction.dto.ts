import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';
import { FinanceTransactionStatus } from '../finance-transaction.enum';

export class CreateFinanceTransactionDto {
  @ApiProperty({ description: 'Trường code', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  code!: string;

  @ApiProperty({ description: 'Trường studentId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  studentId!: string;

  @ApiProperty({ description: 'Trường classId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  classId!: string;

  @ApiProperty({ description: 'Trường branchId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  branchId!: string;

  @ApiProperty({ description: 'Trường tuitionFee', required: true })
  @Transformer.Type(() => Number)
  @Validator.IsNumber()
  @Validator.Min(0)
  @Validator.IsNotEmpty()
  tuitionFee!: number;

  @ApiProperty({
    description: 'Trường status',
    required: true,
    enum: FinanceTransactionStatus,
  })
  @Validator.IsEnum(FinanceTransactionStatus)
  @Validator.IsNotEmpty()
  status!: FinanceTransactionStatus;

  @ApiProperty({ description: 'Trường dueDate', required: true })
  @Validator.IsDateString()
  @Validator.IsNotEmpty()
  dueDate!: string;

  @ApiProperty({ description: 'Trường collectorId', required: false })
  @Validator.IsOptional()
  @Validator.IsUUID()
  collectorId?: string;

  @ApiProperty({ description: 'Trường note', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  note?: string;
}

export class UpdateFinanceTransactionDto extends PartialType(
  CreateFinanceTransactionDto,
  { skipNullProperties: false },
) {}
