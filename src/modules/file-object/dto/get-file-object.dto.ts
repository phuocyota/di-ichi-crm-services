import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';

export class GetFileObjectDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường fileName' })
  @Validator.IsOptional()
  @Validator.IsString()
  fileName?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường mimeType' })
  @Validator.IsOptional()
  @Validator.IsString()
  mimeType?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường sizeBytes' })
  @Validator.IsOptional()
  @Transformer.Type(() => Number)
  @Validator.IsNumber()
  @Validator.Min(0)
  sizeBytes?: number;

  @ApiPropertyOptional({ description: 'Lọc theo trường uploadedBy' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  uploadedBy?: string;
}
