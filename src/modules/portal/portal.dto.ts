import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

/** Các phần của snapshot portal; dùng nội bộ để chỉ truy vấn phần cần thiết. */
export type PortalSnapshotSection =
  | 'courses'
  | 'students'
  | 'enrollments'
  | 'schedules'
  | 'homework'
  | 'submissions'
  | 'scores'
  | 'certificates'
  | 'records'
  | 'notifications'
  | 'documents';

export class PortalRecordDto {
  @IsUUID() classId!: string;
  @IsIn([
    'lesson',
    'quiz',
    'exam',
    'discussion',
    'report',
    'feedback',
    'material',
  ])
  kind!: string;
  @IsOptional() @IsUUID() ownerId?: string;
  @IsOptional() @IsUUID() parentId?: string;
  @IsObject() content!: Record<string, unknown>;
}
export class PortalHomeworkDto {
  @IsUUID() classId!: string;
  @IsString() @MaxLength(300) title!: string;
  @IsString() deadline!: string;
  @IsOptional() @IsString() @MaxLength(20000) note?: string;
}
export class PortalSubmissionDto {
  @IsArray() @IsUUID('4', { each: true }) fileIds!: string[];
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(20000)
  note?: string;
}
export class PortalGradeDto {
  @IsInt() @Min(0) @Max(100) score!: number;
  @IsString() @MaxLength(20000) note!: string;
  @IsBoolean() returned!: boolean;
}
export class PortalAttendanceDto {
  @IsUUID() studentId!: string;
  @IsIn(['present', 'late', 'excused', 'absent']) status!: string;
}
export class PortalAnswersDto {
  @IsArray() @IsInt({ each: true }) answers!: number[];
}
export class PortalProgressDto {
  @IsInt() @Min(0) @Max(100) percent!: number;
}
