import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';

export class GetPermissionDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường code' })
  @Validator.IsOptional()
  @Validator.IsString()
  code?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường name' })
  @Validator.IsOptional()
  @Validator.IsString()
  name?: string;
}
