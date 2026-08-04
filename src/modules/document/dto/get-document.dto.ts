import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';

export class GetDocumentDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường fileId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  fileId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường title' })
  @Validator.IsOptional()
  @Validator.IsString()
  title?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường type' })
  @Validator.IsOptional()
  @Validator.IsIn(['docx', 'pdf', 'pptx', 'xlsx', 'other'])
  @Validator.IsString()
  type?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường ownerId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  ownerId?: string;
}
