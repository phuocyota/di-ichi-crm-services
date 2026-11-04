import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';
import { HomeworkStatus } from '../homework.enum';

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
    enum: HomeworkStatus,
  })
  @Validator.IsEnum(HomeworkStatus)
  @Validator.IsNotEmpty()
  status!: HomeworkStatus;

  @ApiProperty({ description: 'Trường note', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  note?: string;
}

export class UpdateHomeworkDto extends PartialType(CreateHomeworkDto, {
  skipNullProperties: false,
}) {}
