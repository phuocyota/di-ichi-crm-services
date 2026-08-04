import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class ClassDocumentResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường classId', required: true })
  classId!: string;

  @ApiProperty({ description: 'Trường documentId', required: true })
  documentId!: string;
}

export class ClassDocumentListResponseDto extends PaginationResponseDto<ClassDocumentResponseDto> {
  @ApiProperty({
    description: 'Danh sách Gán tài liệu cho lớp',
    type: [ClassDocumentResponseDto],
  })
  declare data: ClassDocumentResponseDto[];
}
