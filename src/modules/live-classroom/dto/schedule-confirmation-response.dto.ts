import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ScheduleConfirmationResponseDto {
  @ApiProperty({ format: 'uuid' }) scheduleId!: string;
  @ApiProperty({ format: 'date-time' }) teacherConfirmedAt!: string;
  @ApiPropertyOptional({ nullable: true, format: 'uuid' })
  teacherConfirmedBy!: string | null;
  @ApiProperty() alreadyConfirmed!: boolean;
}

export class TeacherOnlineScheduleDto {
  @ApiProperty({ format: 'uuid' }) scheduleId!: string;
  @ApiProperty({ format: 'uuid' }) classId!: string;
  @ApiProperty() className!: string;
  @ApiProperty() courseName!: string;
  @ApiPropertyOptional({ nullable: true }) physicalRoom!: string | null;
  @ApiProperty({ format: 'date-time' }) startAt!: string;
  @ApiProperty({ format: 'date-time' }) endAt!: string;
  @ApiProperty() status!: string;
  @ApiProperty() isConfirmed!: boolean;
  @ApiPropertyOptional({ nullable: true, format: 'date-time' })
  teacherConfirmedAt!: string | null;
  @ApiProperty() meetingStarted!: boolean;
  @ApiProperty() canStart!: boolean;
  @ApiPropertyOptional({ nullable: true }) startReason!: string | null;
}
