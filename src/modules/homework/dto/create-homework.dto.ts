import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateHomeworkDto {
  @ApiProperty({ description: 'Trường classId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  classId!: string;

  @ApiProperty({ description: 'Trường scheduleId', required: false })
  @Validator.IsOptional()
  @Validator.IsUUID()
  scheduleId?: string;

  @ApiProperty({ description: 'Trường title', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  title!: string;

  @ApiProperty({ description: 'Trường deadline', required: true })
  @Validator.IsDateString()
  @Validator.IsNotEmpty()
  deadline!: string;

  @ApiProperty({
    description: 'Trường status',
    required: true,
    enum: ['assigned', 'closed', 'cancelled'],
  })
  @Validator.IsIn(['assigned', 'closed', 'cancelled'])
  @Validator.IsString()
  @Validator.IsNotEmpty()
  status!: string;

  @ApiProperty({ description: 'Trường note', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  note?: string;
}

export class UpdateHomeworkDto extends PartialType(CreateHomeworkDto) {}
