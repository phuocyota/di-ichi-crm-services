import { Transform, Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class StudentProfileQueryDto {
  @ApiPropertyOptional({
    enum: [
      'overview',
      'attendance',
      'scores',
      'homework',
      'tuition',
      'history',
      'certificates',
    ],
    default: 'overview',
  })
  @IsIn([
    'overview',
    'attendance',
    'scores',
    'homework',
    'tuition',
    'history',
    'certificates',
  ])
  section = 'overview';

  @ApiPropertyOptional({ default: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ default: 20, maximum: 100 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  size = 20;
}

export class StudentStatusActionDto {
  @ApiProperty({
    example: '2026-10-28',
    description: 'Ngày có hiệu lực, không được ở tương lai',
  })
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  effectiveDate!: string;

  @ApiProperty()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reason!: string;
}

export class TransferStudentClassDto extends StudentStatusActionDto {
  @ApiProperty({
    description: 'Ghi danh hiện tại cần chuyển, không suy ra khi có nhiều lớp',
  })
  @IsUUID()
  enrollmentId!: string;

  @ApiProperty()
  @IsUUID()
  targetClassId!: string;
}

export class ExtendStudentEnrollmentDto {
  @ApiProperty()
  @IsUUID()
  enrollmentId!: string;

  @ApiProperty({
    description:
      'Hạn học mới riêng cho ghi danh, không đổi ngày kết thúc của cả lớp',
  })
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  expiresAt!: string;

  @ApiProperty()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reason!: string;
}

export class TransferStudentBranchDto {
  @ApiProperty({ description: 'Chi nhánh nhận ứng viên', format: 'uuid' })
  @IsUUID()
  branchId!: string;

  @ApiPropertyOptional({
    description: 'Sale phụ trách ở chi nhánh mới; bỏ trống: chưa gán',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  saleUserId?: string;
}
