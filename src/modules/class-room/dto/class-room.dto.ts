import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class ClassRoomResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường classId', required: true })
  classId!: string;

  @ApiProperty({ description: 'Trường roomId', required: true })
  roomId!: string;
}

export class ClassRoomListResponseDto extends PaginationResponseDto<ClassRoomResponseDto> {
  @ApiProperty({
    description: 'Danh sách Phòng học của lớp',
    type: [ClassRoomResponseDto],
  })
  declare data: ClassRoomResponseDto[];
}
