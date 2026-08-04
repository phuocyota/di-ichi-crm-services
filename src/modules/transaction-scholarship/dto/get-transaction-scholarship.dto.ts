import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';

export class GetTransactionScholarshipDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường transactionId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  transactionId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường scholarshipId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  scholarshipId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường appliedAmount' })
  @Validator.IsOptional()
  @Transformer.Type(() => Number)
  @Validator.IsNumber()
  @Validator.Min(0)
  appliedAmount?: number;
}
