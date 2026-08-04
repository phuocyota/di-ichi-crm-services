import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateScheduleDto {
  @ApiProperty({ description: 'Trường classId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  classId!: string;

  @ApiProperty({ description: 'Trường teacherId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  teacherId!: string;

  @ApiProperty({ description: 'Trường roomId', required: false })
  @Validator.IsOptional()
  @Validator.IsUUID()
  roomId?: string;

  @ApiProperty({ description: 'Trường branchId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  branchId!: string;

  @ApiProperty({ description: 'Trường startAt', required: true })
  @Validator.IsDateString()
  @Validator.IsNotEmpty()
  startAt!: string;

  @ApiProperty({ description: 'Trường endAt', required: true })
  @Validator.IsDateString()
  @Validator.IsNotEmpty()
  endAt!: string;

  @ApiProperty({
    description: 'Trường status',
    required: true,
    enum: ['active', 'upcoming', 'checked', 'conflict', 'cancelled', 'makeup'],
  })
  @Validator.IsIn([
    'active',
    'upcoming',
    'checked',
    'conflict',
    'cancelled',
    'makeup',
  ])
  @Validator.IsString()
  @Validator.IsNotEmpty()
  status!: string;

  @ApiProperty({ description: 'Trường lessonNote', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  lessonNote?: string;

  @ApiProperty({ description: 'Trường teacherNote', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  teacherNote?: string;

  @ApiProperty({ description: 'Trường parentScheduleId', required: false })
  @Validator.IsOptional()
  @Validator.IsUUID()
  parentScheduleId?: string;

  @ApiProperty({ description: 'Trường cancelledAt', required: false })
  @Validator.IsOptional()
  @Validator.IsDateString()
  cancelledAt?: string;
}

export class UpdateScheduleDto extends PartialType(CreateScheduleDto) {}
