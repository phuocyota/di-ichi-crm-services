import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';

export class GetMessageJobDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường createdBy' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  createdBy?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường audience' })
  @Validator.IsOptional()
  @Validator.IsString()
  audience?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường title' })
  @Validator.IsOptional()
  @Validator.IsString()
  title?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường status' })
  @Validator.IsOptional()
  @Validator.IsIn(['queued', 'processing', 'completed', 'failed'])
  @Validator.IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường recipientCount' })
  @Validator.IsOptional()
  @Transformer.Type(() => Number)
  @Validator.IsInt()
  @Validator.Min(0)
  recipientCount?: number;
}
