import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';

export class GetRoomDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường branchId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  branchId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường code' })
  @Validator.IsOptional()
  @Validator.IsString()
  code?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường name' })
  @Validator.IsOptional()
  @Validator.IsString()
  name?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường capacity' })
  @Validator.IsOptional()
  @Transformer.Type(() => Number)
  @Validator.IsInt()
  @Validator.Min(0)
  capacity?: number;

  @ApiPropertyOptional({ description: 'Lọc theo trường status' })
  @Validator.IsOptional()
  @Validator.IsString()
  status?: string;
}
