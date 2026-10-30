import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CreateScheduleDto } from '../schedule/dto/create-schedule.dto';

export class WorkspaceRecordDto {
  @ApiProperty({
    enum: [
      'source',
      'campaign',
      'care',
      'teacher-leave',
      'staff-kpi',
      'staff-attendance',
    ],
  })
  @IsIn([
    'source',
    'campaign',
    'care',
    'teacher-leave',
    'staff-kpi',
    'staff-attendance',
  ])
  kind!: string;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(200) name!: string;
  @ApiProperty({ enum: ['active', 'inactive', 'completed', 'cancelled'] })
  @IsIn(['active', 'inactive', 'completed', 'cancelled'])
  status!: string;
  @ApiPropertyOptional({ type: Object }) @IsObject() content!: Record<
    string,
    unknown
  >;
}
export class WorkspaceSchedulesDto {
  @ApiProperty({ type: [CreateScheduleDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(104)
  @ValidateNested({ each: true })
  @Type(() => CreateScheduleDto)
  schedules!: CreateScheduleDto[];
}
export class WorkspaceNotifyDto {
  @ApiPropertyOptional() @IsOptional() @IsUUID() staffId?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() studentId?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() classId?: string;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(200) title!: string;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(10000) content!: string;
}
