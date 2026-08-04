import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class NotificationResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường userId', required: true })
  userId!: string;

  @ApiProperty({ description: 'Trường type', required: true })
  type!: string;

  @ApiProperty({ description: 'Trường title', required: true })
  title!: string;

  @ApiProperty({ description: 'Trường content', required: true })
  content!: string;

  @ApiProperty({ description: 'Trường targetPath', required: false })
  targetPath?: string | null;

  @ApiProperty({ description: 'Trường readAt', required: false })
  readAt?: string | null;
}

export class NotificationListResponseDto extends PaginationResponseDto<NotificationResponseDto> {
  @ApiProperty({
    description: 'Danh sách Thông báo',
    type: [NotificationResponseDto],
  })
  declare data: NotificationResponseDto[];
}
