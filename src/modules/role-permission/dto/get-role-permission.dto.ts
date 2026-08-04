import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';

export class GetRolePermissionDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường roleId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  roleId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường permissionId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  permissionId?: string;
}
