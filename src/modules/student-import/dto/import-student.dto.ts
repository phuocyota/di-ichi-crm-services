import { ApiProperty } from '@nestjs/swagger';

export type ImportSkipReason =
  | 'exists'
  | 'class_not_found'
  | 'course_not_found'
  | 'missing_required_fields'
  | 'error';

export class ImportSkippedDto {
  @ApiProperty({ description: 'Số thứ tự row trong file (1-based, sau khi bỏ header)' })
  rowNumber!: number;

  @ApiProperty({ description: 'Sheet chứa dòng' })
  sheetName!: string;

  @ApiProperty({
    description: 'Lý do skip',
    enum: [
      'exists',
      'class_not_found',
      'course_not_found',
      'missing_required_fields',
      'error',
    ],
  })
  reason!: ImportSkipReason;

  @ApiProperty({ description: 'Mã học viên trong file' })
  studentCode!: string;

  @ApiProperty({ description: 'Tên học viên trong file', required: false })
  studentName?: string;

  @ApiProperty({
    description: 'Thông tin student hiện tại (khi reason=exists)',
    required: false,
  })
  existingStudent?: { id: string; code: string; name: string };

  @ApiProperty({
    description: 'Class code không tìm thấy (khi reason=class_not_found)',
    required: false,
  })
  classCode?: string;

  @ApiProperty({
    description: 'Course level không tìm thấy (khi reason=course_not_found)',
    required: false,
  })
  courseLevel?: number | string;

  @ApiProperty({ description: 'Message lỗi (khi reason=error)', required: false })
  message?: string;
}

export class ImportCreatedDto {
  @ApiProperty()
  rowNumber!: number;

  @ApiProperty()
  sheetName!: string;

  @ApiProperty()
  studentId!: string;

  @ApiProperty()
  studentCode!: string;

  @ApiProperty()
  studentName!: string;

  @ApiProperty({ required: false })
  enrollmentId?: string;

  @ApiProperty({ required: false })
  financeTransactionId?: string;

  @ApiProperty({ required: false })
  paymentId?: string;
}

export class ImportStudentResponseDto {
  @ApiProperty()
  summary!: {
    totalRows: number;
    created: number;
    skipped: number;
  };

  @ApiProperty({ type: [ImportCreatedDto] })
  created!: ImportCreatedDto[];

  @ApiProperty({ type: [ImportSkippedDto] })
  skipped!: ImportSkippedDto[];
}
