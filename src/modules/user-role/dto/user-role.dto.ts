import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class UserRoleResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường userId', required: true })
  userId!: string;

  @ApiProperty({ description: 'Trường roleId', required: true })
  roleId!: string;
}

export class UserRoleListResponseDto extends PaginationResponseDto<UserRoleResponseDto> {
  @ApiProperty({
    description: 'Danh sách Gán vai trò',
    type: [UserRoleResponseDto],
  })
  declare data: UserRoleResponseDto[];
}
