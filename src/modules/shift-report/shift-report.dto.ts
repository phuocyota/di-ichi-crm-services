import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDefined,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  SHIFT_REPORT_KPI_GROUPS,
  SHIFT_REPORT_LONG_TEXT_MAX,
  SHIFT_REPORT_MAX_FOLLOW_UPS,
  SHIFT_REPORT_MAX_TASKS,
  SHIFT_REPORT_SELF_REVIEW_LEVELS,
  SHIFT_REPORT_SHIFT_CODES,
  SHIFT_REPORT_TASK_STATUSES,
  SHIFT_REPORT_TEXT_MAX,
  type ShiftReportKpiGroup,
  type ShiftReportSelfReviewLevel,
  type ShiftReportShiftCode,
  type ShiftReportTaskStatus,
} from './shift-report.constants';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const OPTIONAL_DATE = /^(\d{4}-\d{2}-\d{2})?$/;

/** Chuỗi không bắt buộc: có thể bỏ hoặc để ''. */
const OptionalText = (description: string, max = SHIFT_REPORT_TEXT_MAX) =>
  applyDecorators(
    ApiPropertyOptional({ description, maxLength: max }),
    IsOptional(),
    IsString({ message: `${description} phải là chuỗi` }),
    MaxLength(max, { message: `${description} tối đa ${max} ký tự` }),
  );

export class ShiftReportTaskDto {
  @ApiProperty({
    description: 'Nội dung công việc (bắt buộc)',
    maxLength: SHIFT_REPORT_TEXT_MAX,
  })
  @IsString({ message: 'Nội dung công việc phải là chuỗi' })
  @IsNotEmpty({ message: 'Nội dung công việc là bắt buộc' })
  @MaxLength(SHIFT_REPORT_TEXT_MAX, {
    message: `Nội dung công việc tối đa ${SHIFT_REPORT_TEXT_MAX} ký tự`,
  })
  content!: string;

  @OptionalText('Địa điểm')
  place?: string;

  @OptionalText('Thời gian')
  time?: string;

  @ApiPropertyOptional({
    enum: SHIFT_REPORT_TASK_STATUSES,
    description:
      'Trạng thái: todo (Chưa thực hiện), doing (Đang thực hiện), done (Hoàn thành), transferred (Chuyển ca). Mặc định todo',
  })
  @IsOptional()
  @IsIn(SHIFT_REPORT_TASK_STATUSES, {
    message: 'Trạng thái công việc không hợp lệ',
  })
  status?: ShiftReportTaskStatus;

  @OptionalText('Kết quả')
  result?: string;

  @OptionalText('Người phối hợp')
  collaborator?: string;

  @OptionalText('Ghi chú')
  note?: string;
}

export class ShiftReportFollowUpDto {
  @ApiProperty({
    description: 'Tên khách hàng/học viên cần theo dõi (bắt buộc)',
    maxLength: SHIFT_REPORT_TEXT_MAX,
  })
  @IsString({ message: 'Tên trường hợp theo dõi phải là chuỗi' })
  @IsNotEmpty({ message: 'Tên trường hợp theo dõi là bắt buộc' })
  @MaxLength(SHIFT_REPORT_TEXT_MAX, {
    message: `Tên trường hợp theo dõi tối đa ${SHIFT_REPORT_TEXT_MAX} ký tự`,
  })
  name!: string;

  @OptionalText('Nội dung theo dõi')
  content?: string;

  @OptionalText('Tình trạng')
  status?: string;

  @OptionalText('Hành động tiếp theo')
  nextAction?: string;

  @ApiPropertyOptional({
    description: 'Hạn xử lý (YYYY-MM-DD) hoặc chuỗi rỗng',
    example: '2026-12-31',
  })
  @IsOptional()
  @IsString({ message: 'Hạn xử lý phải là chuỗi' })
  @Matches(OPTIONAL_DATE, {
    message: 'Hạn xử lý phải có dạng YYYY-MM-DD hoặc để trống',
  })
  deadline?: string;

  @OptionalText('Người phụ trách')
  assignee?: string;
}

export class ShiftReportHandoverDto {
  @OptionalText('Khách hàng cần Sale tiếp tục chăm sóc')
  sale?: string;

  @OptionalText('Phụ huynh, học viên cần CSKH tiếp tục xử lý')
  cskh?: string;

  @OptionalText('Công việc chưa hoàn thành')
  unfinished?: string;

  @OptionalText('Công việc cần người khác tiếp nhận')
  needReceiver?: string;

  @OptionalText('Deadline cần xử lý')
  deadline?: string;

  @OptionalText('Vấn đề phát sinh trong ca')
  issues?: string;
}

export class ShiftReportSelfReviewDto {
  @ApiPropertyOptional({
    enum: SHIFT_REPORT_SELF_REVIEW_LEVELS,
    description:
      "Tự đánh giá: excellent (Hoàn thành tốt), done (Hoàn thành), partial (Hoàn thành một phần), not_done (Chưa hoàn thành) hoặc ''",
  })
  @IsOptional()
  @IsIn(SHIFT_REPORT_SELF_REVIEW_LEVELS, {
    message: 'Mức tự đánh giá không hợp lệ',
  })
  level?: ShiftReportSelfReviewLevel;

  @OptionalText('Khó khăn')
  difficulties?: string;

  @OptionalText('Đề xuất hỗ trợ')
  supportNeeded?: string;
}

export class ShiftReportContentDto {
  @ApiProperty({
    enum: SHIFT_REPORT_KPI_GROUPS,
    description: 'Nhóm KPI của báo cáo',
  })
  @IsIn(SHIFT_REPORT_KPI_GROUPS, { message: 'Nhóm KPI phải là sale hoặc cskh' })
  kpiGroup!: ShiftReportKpiGroup;

  @ApiPropertyOptional({
    type: [ShiftReportTaskDto],
    maxItems: SHIFT_REPORT_MAX_TASKS,
    description: 'Công việc trong ca',
  })
  @IsOptional()
  @IsArray({ message: 'Danh sách công việc không hợp lệ' })
  @ArrayMaxSize(SHIFT_REPORT_MAX_TASKS, {
    message: `Tối đa ${SHIFT_REPORT_MAX_TASKS} công việc`,
  })
  @ValidateNested({ each: true })
  @Type(() => ShiftReportTaskDto)
  tasks?: ShiftReportTaskDto[];

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: { type: 'integer', minimum: 0 },
    description:
      'Chỉ số KPI (số nguyên >= 0) theo nhóm đã chọn; key không nhập thì không gửi',
    example: { newLeads: 5, calls: 12 },
  })
  @IsOptional()
  @IsObject({ message: 'KPI phải là object' })
  kpis?: Record<string, number>;

  @OptionalText('Phản hồi nổi bật')
  highlightFeedback?: string;

  @ApiPropertyOptional({
    type: [ShiftReportFollowUpDto],
    maxItems: SHIFT_REPORT_MAX_FOLLOW_UPS,
    description: 'Trường hợp cần theo dõi',
  })
  @IsOptional()
  @IsArray({ message: 'Danh sách theo dõi không hợp lệ' })
  @ArrayMaxSize(SHIFT_REPORT_MAX_FOLLOW_UPS, {
    message: `Tối đa ${SHIFT_REPORT_MAX_FOLLOW_UPS} trường hợp theo dõi`,
  })
  @ValidateNested({ each: true })
  @Type(() => ShiftReportFollowUpDto)
  followUps?: ShiftReportFollowUpDto[];

  @ApiPropertyOptional({
    type: ShiftReportHandoverDto,
    description: 'Bàn giao ca',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => ShiftReportHandoverDto)
  handover?: ShiftReportHandoverDto;

  @OptionalText('Kế hoạch ca tiếp theo', SHIFT_REPORT_LONG_TEXT_MAX)
  nextPlan?: string;

  @OptionalText('Đề xuất', SHIFT_REPORT_LONG_TEXT_MAX)
  suggestions?: string;

  @ApiPropertyOptional({
    type: ShiftReportSelfReviewDto,
    description: 'Tự đánh giá',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => ShiftReportSelfReviewDto)
  selfReview?: ShiftReportSelfReviewDto;
}

export class ShiftReportInputDto {
  @ApiProperty({
    example: '2026-12-30',
    description: 'Ngày làm việc (YYYY-MM-DD)',
  })
  @Matches(DATE, { message: 'workDate phải có dạng YYYY-MM-DD' })
  workDate!: string;

  @ApiProperty({ enum: SHIFT_REPORT_SHIFT_CODES, description: 'Mã ca' })
  @IsIn(SHIFT_REPORT_SHIFT_CODES, { message: 'Mã ca không hợp lệ' })
  shiftCode!: ShiftReportShiftCode;

  @ApiProperty({ example: '07:30', description: 'Giờ bắt đầu (HH:mm)' })
  @Matches(TIME, { message: 'start phải có dạng HH:mm' })
  start!: string;

  @ApiProperty({
    example: '14:30',
    description:
      'Giờ kết thúc (HH:mm); nhỏ hơn hoặc bằng giờ bắt đầu nghĩa là kết thúc ngày hôm sau',
  })
  @Matches(TIME, { message: 'end phải có dạng HH:mm' })
  end!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Phòng ban: bỏ qua nếu nhân viên đã có phòng ban, bắt buộc nếu chưa có. Không đổi được sau khi tạo',
  })
  @IsOptional()
  @IsUUID('all', { message: 'departmentId không hợp lệ' })
  departmentId?: string;

  @ApiProperty({ type: ShiftReportContentDto, description: 'Nội dung báo cáo' })
  @IsDefined({ message: 'content là bắt buộc' })
  @IsObject({ message: 'content phải là object' })
  @ValidateNested()
  @Type(() => ShiftReportContentDto)
  content!: ShiftReportContentDto;
}

export class UpdateShiftReportDto extends ShiftReportInputDto {
  @ApiProperty({
    example: 1,
    description: 'Phiên bản đang sửa (khóa lạc quan)',
  })
  @IsInt({ message: 'version phải là số nguyên' })
  @Min(1, { message: 'version phải lớn hơn hoặc bằng 1' })
  version!: number;
}

export class SubmitShiftReportDto {
  @ApiProperty({
    example: 2,
    description: 'Phiên bản đang gửi (khóa lạc quan)',
  })
  @IsInt({ message: 'version phải là số nguyên' })
  @Min(1, { message: 'version phải lớn hơn hoặc bằng 1' })
  version!: number;
}

export class ShiftReportPageQueryDto {
  @ApiPropertyOptional({
    example: 1,
    minimum: 1,
    description: 'Trang (mặc định 1)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'page phải là số nguyên' })
  @Min(1, { message: 'page phải lớn hơn hoặc bằng 1' })
  page?: number = 1;

  @ApiPropertyOptional({
    example: 20,
    minimum: 1,
    maximum: 100,
    description: 'Số dòng mỗi trang (mặc định 20, tối đa 100)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'size phải là số nguyên' })
  @Min(1, { message: 'size phải lớn hơn hoặc bằng 1' })
  @Max(100, { message: 'size tối đa 100' })
  size?: number = 20;
}

export class ShiftReportAdminQueryDto extends ShiftReportPageQueryDto {
  @ApiPropertyOptional({
    example: '2026-12-01',
    description: 'Từ ngày làm việc (YYYY-MM-DD)',
  })
  @IsOptional()
  @Matches(DATE, { message: 'from phải có dạng YYYY-MM-DD' })
  from?: string;

  @ApiPropertyOptional({
    example: '2026-12-31',
    description: 'Đến ngày làm việc (YYYY-MM-DD)',
  })
  @IsOptional()
  @Matches(DATE, { message: 'to phải có dạng YYYY-MM-DD' })
  to?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Lọc theo chi nhánh (admin chi nhánh chỉ được chọn chi nhánh của mình)',
  })
  @IsOptional()
  @IsUUID('all', { message: 'branchId không hợp lệ' })
  branchId?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Lọc theo phòng ban' })
  @IsOptional()
  @IsUUID('all', { message: 'departmentId không hợp lệ' })
  departmentId?: string;

  @ApiPropertyOptional({
    maxLength: 100,
    description: 'Tìm theo tên hoặc mã nhân viên',
  })
  @IsOptional()
  @IsString({ message: 'search phải là chuỗi' })
  @MaxLength(100, { message: 'search tối đa 100 ký tự' })
  search?: string;
}
