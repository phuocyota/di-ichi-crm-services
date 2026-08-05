import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';
import { MessageJobStatus } from '../message-job.enum';

export class MessageJobResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường audience', required: true })
  audience!: string;

  @ApiProperty({ description: 'Trường title', required: true })
  title!: string;

  @ApiProperty({ description: 'Trường content', required: true })
  content!: string;

  @ApiProperty({
    description: 'Trường status',
    required: true,
    enum: MessageJobStatus,
  })
  status!: MessageJobStatus;

  @ApiProperty({ description: 'Trường recipientCount', required: true })
  recipientCount!: number;
}

export class MessageJobListResponseDto extends PaginationResponseDto<MessageJobResponseDto> {
  @ApiProperty({
    description: 'Danh sách Tác vụ gửi tin',
    type: [MessageJobResponseDto],
  })
  declare data: MessageJobResponseDto[];
}
