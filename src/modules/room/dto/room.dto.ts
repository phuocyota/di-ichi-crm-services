import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class RoomResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường branchId', required: true })
  branchId!: string;

  @ApiProperty({ description: 'Trường code', required: true })
  code!: string;

  @ApiProperty({ description: 'Trường name', required: true })
  name!: string;

  @ApiProperty({ description: 'Trường capacity', required: true })
  capacity!: number;

  @ApiProperty({ description: 'Trường equipment', required: false })
  equipment?: Record<string, unknown> | null;

  @ApiProperty({ description: 'Trường status', required: true })
  status!: string;

  @ApiProperty({ description: 'Mô tả phòng', required: false, nullable: true })
  description?: string | null;
}

export class RoomListResponseDto extends PaginationResponseDto<RoomResponseDto> {
  @ApiProperty({ description: 'Danh sách Phòng học', type: [RoomResponseDto] })
  declare data: RoomResponseDto[];
}
