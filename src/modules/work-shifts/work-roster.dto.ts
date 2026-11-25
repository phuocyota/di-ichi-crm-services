import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class WorkAssignmentDto {
  @ApiProperty() @IsUUID() id!: string;
  @ApiProperty({ enum: ['employee', 'teacher'] })
  @IsIn(['employee', 'teacher'])
  kind!: string;
  @ApiProperty() @IsUUID() personId!: string;
  @ApiProperty() @IsUUID() branchId!: string;
  @ApiProperty() @Matches(/^\d{4}-\d{2}-\d{2}$/) date!: string;
  @ApiProperty() @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) start!: string;
  @ApiProperty() @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) end!: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsIn(['cskh', 'sale'])
  employeeType?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  shiftId?: string;
  @IsOptional() @IsString() @MaxLength(100) shiftName?: string;
  @IsOptional() @IsUUID() classId?: string;
  @IsOptional() @IsUUID() courseId?: string;
  @IsOptional() @IsInt() @Min(1) @Max(12) periods?: number;
  @IsOptional() @IsUUID() originalPersonId?: string;
  @IsOptional() @IsString() @MaxLength(1000) replacementReason?: string;
  @IsOptional() @IsIn(['api']) catalogSource?: string;
  @IsOptional() @IsString() @MaxLength(200) personName?: string;
  @IsOptional() @IsString() @MaxLength(200) personRole?: string;
  @IsOptional() @IsString() @MaxLength(200) classCode?: string;
  @IsOptional() @IsString() @MaxLength(200) className?: string;
  @IsOptional() @IsString() @MaxLength(200) courseName?: string;
}

export class WorkAttendanceDto {
  @ApiProperty() @IsUUID() assignmentId!: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() checkIn?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsDateString() checkOut?: string | null;
  /** `admin`: quản trị viên bổ sung/điều chỉnh; `self`: nhân viên tự chấm công (server ghi). */
  @ApiProperty({ enum: ['admin', 'self'] })
  @IsIn(['admin', 'self'])
  source!: string;
  @ApiProperty() @IsString() @MaxLength(2000) note!: string;
  /**
   * Ảnh chụp lúc nhân viên tự check-in (`file_object.id`), do server gán.
   * Lần lưu roster của admin chỉ được giữ nguyên giá trị cũ hoặc bỏ trống.
   */
  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  checkInPhotoId?: string | null;
}

export class WorkDayOffDto {
  @ApiProperty() @IsUUID() personId!: string;
  @ApiProperty() @IsUUID() branchId!: string;
  @ApiProperty() @Matches(/^\d{4}-\d{2}-\d{2}$/) date!: string;
  @ApiProperty({ enum: ['OFF'] }) @IsIn(['OFF']) shiftId!: string;
}

export class WorkRosterDto {
  @ApiProperty({ type: [WorkAssignmentDto] })
  @IsArray()
  @ArrayMaxSize(5000)
  @ValidateNested({ each: true })
  @Type(() => WorkAssignmentDto)
  assignments!: WorkAssignmentDto[];
  @ApiProperty({ type: [WorkAttendanceDto] })
  @IsArray()
  @ArrayMaxSize(5000)
  @ValidateNested({ each: true })
  @Type(() => WorkAttendanceDto)
  attendance!: WorkAttendanceDto[];
  @ApiProperty({ type: [WorkDayOffDto] })
  @IsArray()
  @ArrayMaxSize(5000)
  @ValidateNested({ each: true })
  @Type(() => WorkDayOffDto)
  preferences!: WorkDayOffDto[];
}
