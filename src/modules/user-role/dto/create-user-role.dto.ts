import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateUserRoleDto {
  @ApiProperty({ description: 'Trường userId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  userId!: string;

  @ApiProperty({ description: 'Trường roleId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  roleId!: string;
}

export class UpdateUserRoleDto extends PartialType(CreateUserRoleDto, {
  skipNullProperties: false,
}) {}
