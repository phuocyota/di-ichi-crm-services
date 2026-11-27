import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { ATTENDANCE_REASON_MAX } from './work-shift-time';

/** Nhân viên tự check-out; lý do bắt buộc khi check-out trước giờ kết thúc ca. */
export class SelfCheckOutDto {
  @ApiPropertyOptional({
    maxLength: ATTENDANCE_REASON_MAX,
    description:
      'Lý do check-out sớm (bắt buộc khi check-out trước giờ kết thúc ca)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(ATTENDANCE_REASON_MAX, { message: 'Lý do tối đa 500 ký tự.' })
  reason?: string;
}

/** Nhân sự sửa giờ check khi nhân viên chấm đúng giờ nhưng gửi trễ. */
export class CorrectAttendanceCheckDto {
  @ApiProperty({
    example: '2026-11-23T07:30:00+07:00',
    description: 'Giờ check đúng (ISO 8601)',
  })
  @IsDateString({}, { message: 'Giờ check không hợp lệ.' })
  checkAt!: string;

  @ApiProperty({
    maxLength: ATTENDANCE_REASON_MAX,
    description: 'Lý do sửa giờ (ghi vào nhật ký thao tác)',
  })
  @IsString()
  @IsNotEmpty({ message: 'Vui lòng nhập lý do sửa giờ.' })
  @MaxLength(ATTENDANCE_REASON_MAX, { message: 'Lý do tối đa 500 ký tự.' })
  note!: string;
}
