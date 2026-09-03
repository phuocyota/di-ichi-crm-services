import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ScheduleStatus } from '../schedule.enum';

class ScheduleSummaryStatisticsDto {
  @ApiProperty() todayClasses!: number;
  @ApiProperty() checkedClasses!: number;
  @ApiProperty() upcomingClasses!: number;
  @ApiProperty() conflictClasses!: number;
}

class CalendarScheduleDto {
  @ApiProperty() id!: string;
  @ApiProperty() classId!: string;
  @ApiProperty() classCode!: string;
  @ApiProperty() className!: string;
  @ApiProperty() courseId!: string;
  @ApiProperty() course!: string;
  @ApiProperty() teacherId!: string;
  @ApiProperty() teacher!: string;
  @ApiPropertyOptional({ nullable: true }) roomId!: string | null;
  @ApiPropertyOptional({ nullable: true }) room!: string | null;
  @ApiProperty() branchId!: string;
  @ApiProperty() branch!: string;
  @ApiProperty({ format: 'date-time' }) start!: string;
  @ApiProperty({ format: 'date-time' }) end!: string;
  @ApiProperty({ enum: ScheduleStatus }) status!: ScheduleStatus;
  @ApiPropertyOptional({ nullable: true }) lessonNote!: string | null;
  @ApiPropertyOptional({ nullable: true }) teacherNote!: string | null;
  @ApiPropertyOptional({ nullable: true }) parentScheduleId!: string | null;
  @ApiPropertyOptional({ nullable: true, format: 'date-time' })
  cancelledAt!: string | null;
  @ApiPropertyOptional({ nullable: true, format: 'date-time' })
  teacherConfirmedAt!: string | null;
  @ApiPropertyOptional({ nullable: true, format: 'uuid' })
  teacherConfirmedBy!: string | null;
  @ApiPropertyOptional({ nullable: true, format: 'date-time' })
  livekitRoomCreatedAt!: string | null;
}

class IdNameOptionDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
}

class ClassOptionDto extends IdNameOptionDto {
  @ApiProperty() code!: string;
  @ApiProperty() courseId!: string;
}

class RoomOptionDto extends IdNameOptionDto {
  @ApiProperty() branchId!: string;
}

class ScheduleFilterOptionsDto {
  @ApiProperty({ type: [IdNameOptionDto] }) branches!: IdNameOptionDto[];
  @ApiProperty({ type: [IdNameOptionDto] }) courses!: IdNameOptionDto[];
  @ApiProperty({ type: [ClassOptionDto] }) classes!: ClassOptionDto[];
  @ApiProperty({ type: [IdNameOptionDto] }) teachers!: IdNameOptionDto[];
  @ApiProperty({ type: [RoomOptionDto] }) rooms!: RoomOptionDto[];
}

export class ScheduleSummaryResponseDto {
  @ApiProperty({ type: ScheduleSummaryStatisticsDto })
  statistics!: ScheduleSummaryStatisticsDto;

  @ApiProperty({ type: [CalendarScheduleDto] })
  schedules!: CalendarScheduleDto[];

  @ApiProperty({ type: ScheduleFilterOptionsDto })
  filterOptions!: ScheduleFilterOptionsDto;

  @ApiProperty({ type: [Object] })
  teacherLeaves!: unknown[];
}
