import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';
import { ReceiptStatus } from '../receipt.enum';

export class GetReceiptDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường code' })
  @Validator.IsOptional()
  @Validator.IsString()
  code?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường paymentId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  paymentId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường transactionId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  transactionId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường status' })
  @Validator.IsOptional()
  @Validator.IsEnum(ReceiptStatus)
  status?: ReceiptStatus;

  @ApiPropertyOptional({ description: 'Lọc theo trường issuedAt' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  issuedAt?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường issuedBy' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  issuedBy?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường cancelledAt' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  cancelledAt?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường cancelledBy' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  cancelledBy?: string;
}
