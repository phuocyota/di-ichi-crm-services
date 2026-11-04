import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateRolePermissionDto {
  @ApiProperty({ description: 'Trường roleId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  roleId!: string;

  @ApiProperty({ description: 'Trường permissionId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  permissionId!: string;
}

export class UpdateRolePermissionDto extends PartialType(
  CreateRolePermissionDto,
  { skipNullProperties: false },
) {}
