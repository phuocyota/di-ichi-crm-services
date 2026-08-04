import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class PermissionResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường code', required: true })
  code!: string;

  @ApiProperty({ description: 'Trường name', required: true })
  name!: string;
}

export class PermissionListResponseDto extends PaginationResponseDto<PermissionResponseDto> {
  @ApiProperty({
    description: 'Danh sách Quyền',
    type: [PermissionResponseDto],
  })
  declare data: PermissionResponseDto[];
}
