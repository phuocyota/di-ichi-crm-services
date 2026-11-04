import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateClassWeeklyScheduleDto {
  @ApiProperty({ description: 'Trường classId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  classId!: string;

  @ApiProperty({ description: 'Trường weekday', required: true })
  @Transformer.Type(() => Number)
  @Validator.IsInt()
  @Validator.Min(0)
  @Validator.Max(6)
  @Validator.IsNotEmpty()
  weekday!: number;

  @Validator.Matches(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/)
  @ApiProperty({ description: 'Trường startTime', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  startTime!: string;

  @Validator.Matches(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/)
  @ApiProperty({ description: 'Trường endTime', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  endTime!: string;
}

export class UpdateClassWeeklyScheduleDto extends PartialType(
  CreateClassWeeklyScheduleDto,
  { skipNullProperties: false },
) {}
