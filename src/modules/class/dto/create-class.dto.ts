import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiProperty, OmitType, PartialType } from '@nestjs/swagger';

export class ClassWeeklyInputDto {
  @Validator.IsInt() @Validator.Min(0) @Validator.Max(6) weekday!: number;
  @Validator.Matches(/^([01]\d|2[0-3]):[0-5]\d$/) startTime!: string;
  @Validator.Matches(/^([01]\d|2[0-3]):[0-5]\d$/) endTime!: string;
}
export class ConvertClassPlanDto {
  @ApiProperty() @Validator.IsUUID() teacherId!: string;
  @ApiProperty({ required: false, nullable: true })
  @Validator.IsOptional()
  @Validator.IsUUID()
  roomId?: string | null;
  @ApiProperty({ description: 'Mã phiên bản trả về từ màn xem trước' })
  @Validator.Matches(/^[a-f0-9]{64}$/)
  planKey!: string;
}
export class QuickClassTeacherDto {
  @ApiProperty() @Validator.IsUUID() requestId!: string;
  @ApiProperty()
  @Transformer.Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @Validator.IsString()
  @Validator.IsNotEmpty()
  @Validator.MaxLength(200)
  name!: string;
  @ApiProperty({ required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  @Validator.MaxLength(50)
  code?: string;
  @ApiProperty({ required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  @Validator.MaxLength(30)
  phone?: string;
  @ApiProperty({ required: true })
  @Transformer.Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @Validator.IsEmail()
  @Validator.MaxLength(254)
  email!: string;
  @ApiProperty({ default: true })
  @Validator.IsBoolean()
  assignToClass!: boolean;
}

export class CreateClassDto {
  @ApiProperty({
    required: false,
    enum: ['planned', 'actual'],
    default: 'planned',
    description:
      'planned: chỉ lưu lịch dự kiến; actual: tạo ngay các buổi học thực tế đến ngày kết thúc (bắt buộc teacherId và lịch tuần)',
  })
  @Validator.IsOptional()
  @Validator.IsIn(['planned', 'actual'])
  scheduleMode?: 'planned' | 'actual';
  @ApiProperty({
    required: false,
    description: 'Giáo viên chính của lớp (thay giáo viên cũ nếu có)',
  })
  @Validator.IsOptional()
  @Validator.IsUUID()
  teacherId?: string;
  @ApiProperty({ required: false, default: false })
  @Validator.IsOptional()
  @Validator.IsBoolean()
  repeatUntilEnd?: boolean;
  @ApiProperty({ required: false, type: [ClassWeeklyInputDto] })
  @Validator.IsOptional()
  @Validator.IsArray()
  @Validator.ArrayMaxSize(21)
  @Validator.ValidateNested({ each: true })
  @Transformer.Type(() => ClassWeeklyInputDto)
  weeklySchedule?: ClassWeeklyInputDto[];
  @ApiProperty({ description: 'Trường code', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  code!: string;

  @ApiProperty({ description: 'Trường courseId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  courseId!: string;

  @ApiProperty({ description: 'Trường name', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  name!: string;

  @ApiProperty({ description: 'Trường maxSize', required: true })
  @Transformer.Type(() => Number)
  @Validator.IsInt()
  @Validator.Min(0)
  @Validator.IsNotEmpty()
  maxSize!: number;

  @ApiProperty({ description: 'Trường startDate', required: true })
  @Validator.IsDateString()
  @Validator.IsNotEmpty()
  startDate!: string;

  @ApiProperty({ description: 'Trường endDate', required: true })
  @Validator.IsDateString()
  @Validator.IsNotEmpty()
  endDate!: string;

  @ApiProperty({ description: 'Trường status', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  status!: string;

  @ApiProperty({ description: 'Trường note', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  note?: string;

  @ApiProperty({ description: 'Trường deletedAt', required: false })
  @Validator.IsOptional()
  @Validator.IsDateString()
  deletedAt?: string;
}

export class UpdateClassDto extends PartialType(
  OmitType(CreateClassDto, [
    'weeklySchedule',
    'repeatUntilEnd',
    'scheduleMode',
    'teacherId',
  ] as const),
  { skipNullProperties: false },
) {}
