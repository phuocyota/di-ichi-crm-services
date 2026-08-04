import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';

export class GetPaymentDto extends PaginationRequestDto {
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

  @ApiPropertyOptional({ description: 'Lọc theo trường method' })
  @Validator.IsOptional()
  @Validator.IsIn(['qr', 'cash', 'transfer', 'card'])
  @Validator.IsString()
  method?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường paidAt' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  paidAt?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường externalReference' })
  @Validator.IsOptional()
  @Validator.IsString()
  externalReference?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường status' })
  @Validator.IsOptional()
  @Validator.IsIn(['pending', 'successful', 'cancelled', 'reversed'])
  @Validator.IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường collectorId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  collectorId?: string;
}
