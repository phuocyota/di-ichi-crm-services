import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateAttendanceRecordDto {
  @ApiProperty({ description: 'Trường scheduleId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  scheduleId!: string;

  @ApiProperty({ description: 'Trường studentId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  studentId!: string;

  @ApiProperty({ description: 'Trường checkedInAt', required: true })
  @Validator.IsDateString()
  @Validator.IsNotEmpty()
  checkedInAt!: string;
}

export class UpdateAttendanceRecordDto extends PartialType(
  CreateAttendanceRecordDto,
  { skipNullProperties: false },
) {}
