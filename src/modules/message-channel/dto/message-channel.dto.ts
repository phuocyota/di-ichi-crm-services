import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class MessageChannelResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường messageJobId', required: true })
  messageJobId!: string;

  @ApiProperty({ description: 'Trường channel', required: true })
  channel!: string;

  @ApiProperty({ description: 'Trường status', required: true })
  status!: string;
}

export class MessageChannelListResponseDto extends PaginationResponseDto<MessageChannelResponseDto> {
  @ApiProperty({
    description: 'Danh sách Kênh gửi tin',
    type: [MessageChannelResponseDto],
  })
  declare data: MessageChannelResponseDto[];
}
