import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';
import { QrPaymentStatus } from '../qr-payment.enum';

export class GetQrPaymentDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường transactionId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  transactionId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường amount' })
  @Validator.IsOptional()
  @Transformer.Type(() => Number)
  @Validator.IsNumber()
  @Validator.Min(0)
  amount?: number;

  @ApiPropertyOptional({ description: 'Lọc theo trường status' })
  @Validator.IsOptional()
  @Validator.IsEnum(QrPaymentStatus)
  status?: QrPaymentStatus;

  @ApiPropertyOptional({ description: 'Lọc theo trường expiresAt' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  expiresAt?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường externalReference' })
  @Validator.IsOptional()
  @Validator.IsString()
  externalReference?: string;
}
