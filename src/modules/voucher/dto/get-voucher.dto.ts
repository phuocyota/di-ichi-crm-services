import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';

export class GetVoucherDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường code' })
  @Validator.IsOptional()
  @Validator.IsString()
  code?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường discountType' })
  @Validator.IsOptional()
  @Validator.IsIn(['fixed', 'percentage'])
  @Validator.IsString()
  discountType?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường discountValue' })
  @Validator.IsOptional()
  @Transformer.Type(() => Number)
  @Validator.IsNumber()
  @Validator.Min(0)
  discountValue?: number;

  @ApiPropertyOptional({ description: 'Lọc theo trường validFrom' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  validFrom?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường validTo' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  validTo?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường usageLimit' })
  @Validator.IsOptional()
  @Transformer.Type(() => Number)
  @Validator.IsInt()
  @Validator.Min(0)
  usageLimit?: number;

  @ApiPropertyOptional({ description: 'Lọc theo trường status' })
  @Validator.IsOptional()
  @Validator.IsString()
  status?: string;
}
