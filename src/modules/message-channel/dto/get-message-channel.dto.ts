import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';

export class GetMessageChannelDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường messageJobId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  messageJobId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường channel' })
  @Validator.IsOptional()
  @Validator.IsString()
  channel?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường status' })
  @Validator.IsOptional()
  @Validator.IsString()
  status?: string;
}
