import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class DocumentResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường fileId', required: true })
  fileId!: string;

  @ApiProperty({ description: 'Trường title', required: true })
  title!: string;

  @ApiProperty({
    description: 'Trường type',
    required: true,
    enum: ['docx', 'pdf', 'pptx', 'xlsx', 'other'],
  })
  type!: string;

  @ApiProperty({ description: 'Trường ownerId', required: true })
  ownerId!: string;
}

export class DocumentListResponseDto extends PaginationResponseDto<DocumentResponseDto> {
  @ApiProperty({
    description: 'Danh sách Tài liệu',
    type: [DocumentResponseDto],
  })
  declare data: DocumentResponseDto[];
}
