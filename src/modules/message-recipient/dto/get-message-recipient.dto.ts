import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';

export class GetMessageRecipientDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường messageJobId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  messageJobId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường recipientType' })
  @Validator.IsOptional()
  @Validator.IsString()
  recipientType?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường recipientId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  recipientId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường deliveryStatus' })
  @Validator.IsOptional()
  @Validator.IsIn(['queued', 'sent', 'delivered', 'failed'])
  @Validator.IsString()
  deliveryStatus?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường deliveredAt' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  deliveredAt?: string;
}
