import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { ATTENDANCE_REASON_MAX } from './work-shift-time';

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
