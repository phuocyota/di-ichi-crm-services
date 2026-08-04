import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';

export class GetUserRoleDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường userId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  userId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường roleId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  roleId?: string;
}
