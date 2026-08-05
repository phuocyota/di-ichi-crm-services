import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';
import { DebtScheduleStatus } from '../debt-schedule.enum';

export class GetDebtScheduleDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường transactionId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  transactionId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường amount' })
  @Validator.IsOptional()
  @Transformer.Type(() => Number)
  @Validator.IsNumber()
  @Validator.Min(0)
  amount?: number;

  @ApiPropertyOptional({ description: 'Lọc theo trường dueDate' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  dueDate?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường status' })
  @Validator.IsOptional()
  @Validator.IsEnum(DebtScheduleStatus)
  status?: DebtScheduleStatus;
}
