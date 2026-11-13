import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  Max,
  Min,
} from 'class-validator';
export class UpdateOnlineSessionDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  waitingRoomEnabled?: boolean;
}
export class EndOnlineSessionDto {
  @ApiPropertyOptional({ enum: ['teacher_ended', 'admin_ended'] })
  @IsOptional()
  @IsIn(['teacher_ended', 'admin_ended'])
  reason?: string;
}
export class OnlineAdmissionDto {
  @ApiProperty({ enum: ['admit'], description: 'Sprint 1 chỉ hỗ trợ gỡ cấm' })
  @IsIn(['admit'])
  decision!: 'admit';
}
export class OnlineClassroomSettingsDto {
  @ApiProperty({ minimum: 0.1, maximum: 1 })
  @IsNumber()
  @Min(0.1)
  @Max(1)
  attendanceMinRatio!: number;
  @ApiProperty({ minimum: 0, maximum: 120 })
  @IsInt()
  @Min(0)
  @Max(120)
  attendanceLateGraceMinutes!: number;
  @ApiProperty() @IsBoolean() attendanceAutoApply!: boolean;
}
