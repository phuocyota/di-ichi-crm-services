import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateDebtScheduleDto {
  @ApiProperty({ description: 'Trường transactionId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  transactionId!: string;

  @ApiProperty({ description: 'Trường amount', required: true })
  @Transformer.Type(() => Number)
  @Validator.IsNumber()
  @Validator.Min(0)
  @Validator.IsNotEmpty()
  amount!: number;

  @ApiProperty({ description: 'Trường dueDate', required: true })
  @Validator.IsDateString()
  @Validator.IsNotEmpty()
  dueDate!: string;

  @ApiProperty({
    description: 'Trường status',
    required: true,
    enum: ['pending', 'paid', 'overdue', 'cancelled'],
  })
  @Validator.IsIn(['pending', 'paid', 'overdue', 'cancelled'])
  @Validator.IsString()
  @Validator.IsNotEmpty()
  status!: string;

  @ApiProperty({ description: 'Trường note', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  note?: string;
}

export class UpdateDebtScheduleDto extends PartialType(CreateDebtScheduleDto) {}
