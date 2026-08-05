import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';
import { DebtScheduleStatus } from '../debt-schedule.enum';

export class DebtScheduleResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường transactionId', required: true })
  transactionId!: string;

  @ApiProperty({ description: 'Trường amount', required: true })
  amount!: number;

  @ApiProperty({ description: 'Trường dueDate', required: true })
  dueDate!: string;

  @ApiProperty({
    description: 'Trường status',
    required: true,
    enum: DebtScheduleStatus,
  })
  status!: DebtScheduleStatus;

  @ApiProperty({ description: 'Trường note', required: false })
  note?: string | null;
}

export class DebtScheduleListResponseDto extends PaginationResponseDto<DebtScheduleResponseDto> {
  @ApiProperty({
    description: 'Danh sách Lịch công nợ',
    type: [DebtScheduleResponseDto],
  })
  declare data: DebtScheduleResponseDto[];
}
