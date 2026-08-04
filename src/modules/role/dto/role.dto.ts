import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class RoleResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường code', required: true })
  code!: string;

  @ApiProperty({ description: 'Trường name', required: true })
  name!: string;
}

export class RoleListResponseDto extends PaginationResponseDto<RoleResponseDto> {
  @ApiProperty({ description: 'Danh sách Vai trò', type: [RoleResponseDto] })
  declare data: RoleResponseDto[];
}
