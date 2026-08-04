import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class RolePermissionResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường roleId', required: true })
  roleId!: string;

  @ApiProperty({ description: 'Trường permissionId', required: true })
  permissionId!: string;
}

export class RolePermissionListResponseDto extends PaginationResponseDto<RolePermissionResponseDto> {
  @ApiProperty({
    description: 'Danh sách Gán quyền',
    type: [RolePermissionResponseDto],
  })
  declare data: RolePermissionResponseDto[];
}
