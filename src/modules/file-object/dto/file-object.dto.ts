import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class FileObjectResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường fileName', required: true })
  fileName!: string;

  @ApiProperty({ description: 'Trường mimeType', required: true })
  mimeType!: string;

  @ApiProperty({ description: 'Trường sizeBytes', required: true })
  sizeBytes!: number;

  @ApiProperty({ description: 'Trường storageKey', required: true })
  storageKey!: string;

  @ApiProperty({ description: 'Trường uploadedBy', required: true })
  uploadedBy!: string;
}

export class FileObjectListResponseDto extends PaginationResponseDto<FileObjectResponseDto> {
  @ApiProperty({
    description: 'Danh sách Tệp tin',
    type: [FileObjectResponseDto],
  })
  declare data: FileObjectResponseDto[];
}
