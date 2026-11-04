# DTO Catalog

Ngày phân tích: 04/11/2026. Phạm vi: checkout hiện tại, không phải chứng nhận production. [Nguồn composition root](../../src/app.module.ts).

Phụ lục static cho API_INVENTORY.md. Liệt kê toàn bộ 374 class trong các file DTO, bao gồm request và response. Không ghi initializer/example chứa credential. Các decorator Swagger được bỏ khỏi bảng field; validator/transform giữ lại. Inheritance/PartialType cần đọc cùng base class. TypeScript optional không thay thế runtime @IsOptional.

## BaseDto

[BaseDto](../../src/common/dto/base.dto.ts#L3).

| Field | Type | Validator / transformation |
|---|---|---|
| `id` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `createdBy` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `updatedBy` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `createdAt` | `Date` | `Không có validator cục bộ; xem base/inferred usage` |
| `updatedAt` | `Date` | `Không có validator cục bộ; xem base/inferred usage` |

## MaxCodeResponseDto

[MaxCodeResponseDto](../../src/common/dto/base.dto.ts#L11).

| Field | Type | Validator / transformation |
|---|---|---|
| `maxCode` | `number` | `Không có validator cục bộ; xem base/inferred usage` |

## PaginationRequestDto

[PaginationRequestDto](../../src/common/dto/pagination.dto.ts#L5).

| Field | Type | Validator / transformation |
|---|---|---|
| `page?` | `number` | `@IsOptional() @Type(() => Number) @IsInt({ message: 'page phải là một số' }) @Min(1, { message: 'page phải lớn hơn hoặc bằng 1' })` |
| `size?` | `number` | `@IsOptional() @Type(() => Number) @IsInt({ message: 'size phải là một số' }) @Min(1, { message: 'size phải lớn hơn hoặc bằng 1' }) @Max(100)` |
| `search?` | `string` | `@IsOptional()` |

## PaginationResponseDto

[PaginationResponseDto](../../src/common/dto/pagination.dto.ts#L41).

| Field | Type | Validator / transformation |
|---|---|---|
| `page` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `size` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `total` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `data` | `T[]` | `Không có validator cục bộ; xem base/inferred usage` |

## AttendanceRecordResponseDto

[AttendanceRecordResponseDto](../../src/modules/attendance-record/dto/attendance-record.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `scheduleId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `studentId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `checkedInAt` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## AttendanceRecordListResponseDto

[AttendanceRecordListResponseDto](../../src/modules/attendance-record/dto/attendance-record.dto.ts#L16) — extends `extends PaginationResponseDto<AttendanceRecordResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `AttendanceRecordResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateAttendanceRecordDto

[CreateAttendanceRecordDto](../../src/modules/attendance-record/dto/create-attendance-record.dto.ts#L4).

| Field | Type | Validator / transformation |
|---|---|---|
| `scheduleId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `studentId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `checkedInAt` | `string` | `@Validator.IsDateString() @Validator.IsNotEmpty()` |

## UpdateAttendanceRecordDto

[UpdateAttendanceRecordDto](../../src/modules/attendance-record/dto/create-attendance-record.dto.ts#L21) — extends `extends PartialType( CreateAttendanceRecordDto, )`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetAttendanceRecordDto

[GetAttendanceRecordDto](../../src/modules/attendance-record/dto/get-attendance-record.dto.ts#L5) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `scheduleId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `studentId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `checkedInAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |

## AuditLogResponseDto

[AuditLogResponseDto](../../src/modules/audit-log/dto/audit-log.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `actorUserId?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `entityType` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `entityId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `action` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `beforeData?` | `Record<string, unknown> \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `afterData?` | `Record<string, unknown> \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `note?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |

## AuditLogListResponseDto

[AuditLogListResponseDto](../../src/modules/audit-log/dto/audit-log.dto.ts#L28) — extends `extends PaginationResponseDto<AuditLogResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `AuditLogResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateAuditLogDto

[CreateAuditLogDto](../../src/modules/audit-log/dto/create-audit-log.dto.ts#L4).

| Field | Type | Validator / transformation |
|---|---|---|
| `actorUserId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `entityType` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `entityId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `action` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `beforeData?` | `Record<string, unknown>` | `@Validator.IsOptional() @Validator.IsObject()` |
| `afterData?` | `Record<string, unknown>` | `@Validator.IsOptional() @Validator.IsObject()` |
| `note?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |

## UpdateAuditLogDto

[UpdateAuditLogDto](../../src/modules/audit-log/dto/create-audit-log.dto.ts#L41) — extends `extends PartialType(CreateAuditLogDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetAuditLogDto

[GetAuditLogDto](../../src/modules/audit-log/dto/get-audit-log.dto.ts#L5) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `actorUserId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `entityType?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `entityId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `action?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |

## ChangeStudentPasswordDto

[ChangeStudentPasswordDto](../../src/modules/auth/dto/change-student-password.dto.ts#L3).

| Field | Type | Validator / transformation |
|---|---|---|
| `currentPassword` | `string` | `@IsString() @IsNotEmpty() @IsByteLength(1, 72)` |
| `newPassword` | `string` | `@IsString() @MinLength(8, { message: 'Mật khẩu mới cần ít nhất 8 ký tự' }) @IsByteLength(8, 72)` |

## LoginResponseDto

[LoginResponseDto](../../src/modules/auth/dto/login-response.dto.ts#L4).

| Field | Type | Validator / transformation |
|---|---|---|
| `accessToken` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `userId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `userType` | `UserType` | `Không có validator cục bộ; xem base/inferred usage` |
| `deviceId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `branchId?` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `adminScope?` | `'branch' \| 'system'` | `Không có validator cục bộ; xem base/inferred usage` |

## StaffLoginResponseDto

[StaffLoginResponseDto](../../src/modules/auth/dto/login-response.dto.ts#L24) — extends `extends LoginResponseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `branchId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `fullName` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## StudentLoginResponseDto

[StudentLoginResponseDto](../../src/modules/auth/dto/login-response.dto.ts#L32) — extends `extends LoginResponseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `fullName` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## LoginDto

[LoginDto](../../src/modules/auth/dto/login.dto.ts#L5).

| Field | Type | Validator / transformation |
|---|---|---|
| `email` | `string` | `@Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim().toLowerCase() : value, ) @Validator.IsEmail()` |
| `password` | `string` | `@Validator.IsString() @Validator.IsNotEmpty() @Validator.MaxLength(200)` |

## AuthSessionResponseDto

[AuthSessionResponseDto](../../src/modules/auth-session/dto/auth-session.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `userId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `expiresAt` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `revokedAt?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `ipAddress?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `userAgent?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |

## AuthSessionListResponseDto

[AuthSessionListResponseDto](../../src/modules/auth-session/dto/auth-session.dto.ts#L22) — extends `extends PaginationResponseDto<AuthSessionResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `AuthSessionResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateAuthSessionDto

[CreateAuthSessionDto](../../src/modules/auth-session/dto/create-auth-session.dto.ts#L4).

| Field | Type | Validator / transformation |
|---|---|---|
| `userId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `expiresAt` | `string` | `@Validator.IsDateString() @Validator.IsNotEmpty()` |
| `revokedAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `ipAddress?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `userAgent?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `refreshToken` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |

## UpdateAuthSessionDto

[UpdateAuthSessionDto](../../src/modules/auth-session/dto/create-auth-session.dto.ts#L40) — extends `extends PartialType(CreateAuthSessionDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetAuthSessionDto

[GetAuthSessionDto](../../src/modules/auth-session/dto/get-auth-session.dto.ts#L5) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `userId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `expiresAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `revokedAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `ipAddress?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |

## BranchResponseDto

[BranchResponseDto](../../src/modules/branch/dto/branch.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `code` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `name` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `address?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## BranchListResponseDto

[BranchListResponseDto](../../src/modules/branch/dto/branch.dto.ts#L19) — extends `extends PaginationResponseDto<BranchResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `BranchResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateBranchDto

[CreateBranchDto](../../src/modules/branch/dto/create-branch.dto.ts#L4).

| Field | Type | Validator / transformation |
|---|---|---|
| `code` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `name` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `address?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `status` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |

## UpdateBranchDto

[UpdateBranchDto](../../src/modules/branch/dto/create-branch.dto.ts#L26) — extends `extends PartialType(CreateBranchDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetBranchDto

[GetBranchDto](../../src/modules/branch/dto/get-branch.dto.ts#L5) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `code?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `name?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `status?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |

## CandidateAppointmentResponseDto

[CandidateAppointmentResponseDto](../../src/modules/candidate-appointment/dto/candidate-appointment.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `branchId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `candidateId?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `customerId?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `customer` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `phone` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `scheduledAt` | `Date` | `Không có validator cục bộ; xem base/inferred usage` |
| `type` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `room` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## CandidateAppointmentListResponseDto

[CandidateAppointmentListResponseDto](../../src/modules/candidate-appointment/dto/candidate-appointment.dto.ts#L34) — extends `extends PaginationResponseDto<CandidateAppointmentResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `CandidateAppointmentResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateCandidateAppointmentDto

[CreateCandidateAppointmentDto](../../src/modules/candidate-appointment/dto/create-candidate-appointment.dto.ts#L8).

| Field | Type | Validator / transformation |
|---|---|---|
| `branchId` | `string` | `@Validator.IsUUID()` |
| `candidateId?` | `string \| null` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `customer?` | `string` | `@Validator.ValidateIf( (value: CreateCandidateAppointmentDto) => !value.candidateId, ) @Validator.IsString() @Validator.IsNotEmpty()` |
| `phone?` | `string` | `@Validator.ValidateIf( (value: CreateCandidateAppointmentDto) => !value.candidateId, ) @Validator.IsString() @Validator.IsNotEmpty()` |
| `scheduledAt` | `string` | `@Validator.IsDateString()` |
| `type` | `(typeof CANDIDATE_APPOINTMENT_TYPES)[number]` | `@Validator.IsIn(CANDIDATE_APPOINTMENT_TYPES)` |
| `room` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `status` | `(typeof CANDIDATE_APPOINTMENT_STATUSES)[number]` | `@Validator.IsIn(CANDIDATE_APPOINTMENT_STATUSES)` |

## UpdateCandidateAppointmentDto

[UpdateCandidateAppointmentDto](../../src/modules/candidate-appointment/dto/create-candidate-appointment.dto.ts#L52) — extends `extends PartialType( CreateCandidateAppointmentDto, )`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetCandidateAppointmentDto

[GetCandidateAppointmentDto](../../src/modules/candidate-appointment/dto/get-candidate-appointment.dto.ts#L16).

| Field | Type | Validator / transformation |
|---|---|---|
| `branchId` | `string` | `@Validator.IsUUID()` |
| `q?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `status?` | `(typeof CANDIDATE_APPOINTMENT_STATUSES)[number]` | `@Validator.IsOptional() @Validator.IsIn(CANDIDATE_APPOINTMENT_STATUSES)` |
| `type?` | `(typeof CANDIDATE_APPOINTMENT_TYPES)[number]` | `@Validator.IsOptional() @Validator.IsIn(CANDIDATE_APPOINTMENT_TYPES)` |
| `dateFrom?` | `string` | `@Validator.IsOptional() @Validator.IsDateString({ strict: true }) @Validator.Matches(/^\d{4}-\d{2}-\d{2}$/)` |
| `dateTo?` | `string` | `@Validator.IsOptional() @Validator.IsDateString({ strict: true }) @Validator.Matches(/^\d{4}-\d{2}-\d{2}$/)` |
| `page` | `inferred` | `@Type(() => Number) @Validator.IsInt() @Validator.Min(1)` |
| `size` | `inferred` | `@Type(() => Number) @Validator.IsInt() @Validator.Min(1) @Validator.Max(100)` |
| `sortBy` | `(typeof APPOINTMENT_SORT_FIELDS)[number]` | `@Validator.IsIn(APPOINTMENT_SORT_FIELDS)` |
| `sortOrder` | `'asc' \| 'desc'` | `@Validator.IsIn(['asc', 'desc'])` |

## ClassStatisticsDto

[ClassStatisticsDto](../../src/modules/class/dto/class-summary.dto.ts#L3).

| Field | Type | Validator / transformation |
|---|---|---|
| `totalClasses` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `activeClasses` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `upcomingClasses` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `finishedClasses` | `number` | `Không có validator cục bộ; xem base/inferred usage` |

## MonthlyClassDto

[MonthlyClassDto](../../src/modules/class/dto/class-summary.dto.ts#L10).

| Field | Type | Validator / transformation |
|---|---|---|
| `month` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `classes` | `number` | `Không có validator cục bộ; xem base/inferred usage` |

## ClassStatusDistributionDto

[ClassStatusDistributionDto](../../src/modules/class/dto/class-summary.dto.ts#L15).

| Field | Type | Validator / transformation |
|---|---|---|
| `name` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `value` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `fill` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## ClassChartsDto

[ClassChartsDto](../../src/modules/class/dto/class-summary.dto.ts#L21).

| Field | Type | Validator / transformation |
|---|---|---|
| `monthlyClasses` | `MonthlyClassDto[]` | `Không có validator cục bộ; xem base/inferred usage` |
| `statusDistribution` | `ClassStatusDistributionDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## ClassSummaryResponseDto

[ClassSummaryResponseDto](../../src/modules/class/dto/class-summary.dto.ts#L29).

| Field | Type | Validator / transformation |
|---|---|---|
| `statistics` | `ClassStatisticsDto` | `Không có validator cục bộ; xem base/inferred usage` |
| `charts` | `ClassChartsDto` | `Không có validator cục bộ; xem base/inferred usage` |

## ClassResponseDto

[ClassResponseDto](../../src/modules/class/dto/class.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `plannedSchedule?` | `import('../class-schedule-plan').ClassSchedulePlan \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `code` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `courseId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `name` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `maxSize` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `startDate` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `endDate` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `note?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `deletedAt?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |

## ClassListResponseDto

[ClassListResponseDto](../../src/modules/class/dto/class.dto.ts#L41) — extends `extends PaginationResponseDto<ClassResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `ClassResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## ClassWeeklyInputDto

[ClassWeeklyInputDto](../../src/modules/class/dto/create-class.dto.ts#L5).

| Field | Type | Validator / transformation |
|---|---|---|
| `weekday` | `number` | `@Validator.IsInt() @Validator.Min(0) @Validator.Max(6)` |
| `startTime` | `string` | `@Validator.Matches(/^([01]\d\|2[0-3]):[0-5]\d$/)` |
| `endTime` | `string` | `@Validator.Matches(/^([01]\d\|2[0-3]):[0-5]\d$/)` |

## ConvertClassPlanDto

[ConvertClassPlanDto](../../src/modules/class/dto/create-class.dto.ts#L10).

| Field | Type | Validator / transformation |
|---|---|---|
| `teacherId` | `string` | `@Validator.IsUUID()` |
| `roomId?` | `string \| null` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `planKey` | `string` | `@Validator.Matches(/^[a-f0-9]{64}$/)` |

## QuickClassTeacherDto

[QuickClassTeacherDto](../../src/modules/class/dto/create-class.dto.ts#L20).

| Field | Type | Validator / transformation |
|---|---|---|
| `requestId` | `string` | `@Validator.IsUUID()` |
| `name` | `string` | `@Transformer.Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value, ) @Validator.IsString() @Validator.IsNotEmpty() @Validator.MaxLength(200)` |
| `code?` | `string` | `@Validator.IsOptional() @Validator.IsString() @Validator.MaxLength(50)` |
| `phone?` | `string` | `@Validator.IsOptional() @Validator.IsString() @Validator.MaxLength(30)` |
| `email` | `string` | `@Transformer.Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim().toLowerCase() : value, ) @Validator.IsEmail() @Validator.MaxLength(254)` |
| `assignToClass` | `boolean` | `@Validator.IsBoolean()` |

## CreateClassDto

[CreateClassDto](../../src/modules/class/dto/create-class.dto.ts#L52).

| Field | Type | Validator / transformation |
|---|---|---|
| `repeatUntilEnd?` | `boolean` | `@Validator.IsOptional() @Validator.IsBoolean()` |
| `weeklySchedule?` | `ClassWeeklyInputDto[]` | `@Validator.IsOptional() @Validator.IsArray() @Validator.ArrayMaxSize(21) @Validator.ValidateNested({ each: true }) @Transformer.Type(() => ClassWeeklyInputDto)` |
| `code` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `courseId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `name` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `maxSize` | `number` | `@Transformer.Type(() => Number) @Validator.IsInt() @Validator.Min(0) @Validator.IsNotEmpty()` |
| `startDate` | `string` | `@Validator.IsDateString() @Validator.IsNotEmpty()` |
| `endDate` | `string` | `@Validator.IsDateString() @Validator.IsNotEmpty()` |
| `status` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `note?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `deletedAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |

## UpdateClassDto

[UpdateClassDto](../../src/modules/class/dto/create-class.dto.ts#L112) — extends `extends PartialType( OmitType(CreateClassDto, ['weeklySchedule', 'repeatUntilEnd'] as const), )`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetClassDto

[GetClassDto](../../src/modules/class/dto/get-class.dto.ts#L6) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `code?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `courseId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `name?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `maxSize?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsInt() @Validator.Min(0)` |
| `startDate?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `endDate?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `status?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `deletedAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |

## ClassDocumentResponseDto

[ClassDocumentResponseDto](../../src/modules/class-document/dto/class-document.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `classId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `documentId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## ClassDocumentListResponseDto

[ClassDocumentListResponseDto](../../src/modules/class-document/dto/class-document.dto.ts#L13) — extends `extends PaginationResponseDto<ClassDocumentResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `ClassDocumentResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateClassDocumentDto

[CreateClassDocumentDto](../../src/modules/class-document/dto/create-class-document.dto.ts#L4).

| Field | Type | Validator / transformation |
|---|---|---|
| `classId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `documentId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |

## UpdateClassDocumentDto

[UpdateClassDocumentDto](../../src/modules/class-document/dto/create-class-document.dto.ts#L16) — extends `extends PartialType( CreateClassDocumentDto, )`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetClassDocumentDto

[GetClassDocumentDto](../../src/modules/class-document/dto/get-class-document.dto.ts#L5) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `classId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `documentId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |

## ClassRoomResponseDto

[ClassRoomResponseDto](../../src/modules/class-room/dto/class-room.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `classId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `roomId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## ClassRoomListResponseDto

[ClassRoomListResponseDto](../../src/modules/class-room/dto/class-room.dto.ts#L13) — extends `extends PaginationResponseDto<ClassRoomResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `ClassRoomResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateClassRoomDto

[CreateClassRoomDto](../../src/modules/class-room/dto/create-class-room.dto.ts#L4).

| Field | Type | Validator / transformation |
|---|---|---|
| `classId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `roomId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |

## UpdateClassRoomDto

[UpdateClassRoomDto](../../src/modules/class-room/dto/create-class-room.dto.ts#L16) — extends `extends PartialType(CreateClassRoomDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetClassRoomDto

[GetClassRoomDto](../../src/modules/class-room/dto/get-class-room.dto.ts#L5) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `classId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `roomId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |

## ClassStaffResponseDto

[ClassStaffResponseDto](../../src/modules/class-staff/dto/class-staff.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `classId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `staffId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `role` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## ClassStaffListResponseDto

[ClassStaffListResponseDto](../../src/modules/class-staff/dto/class-staff.dto.ts#L20) — extends `extends PaginationResponseDto<ClassStaffResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `ClassStaffResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateClassStaffDto

[CreateClassStaffDto](../../src/modules/class-staff/dto/create-class-staff.dto.ts#L4).

| Field | Type | Validator / transformation |
|---|---|---|
| `classId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `staffId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `role` | `string` | `@Validator.IsIn(['teacher', 'assistant']) @Validator.IsString() @Validator.IsNotEmpty()` |

## UpdateClassStaffDto

[UpdateClassStaffDto](../../src/modules/class-staff/dto/create-class-staff.dto.ts#L26) — extends `extends PartialType(CreateClassStaffDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetClassStaffDto

[GetClassStaffDto](../../src/modules/class-staff/dto/get-class-staff.dto.ts#L5) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `classId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `staffId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `role?` | `string` | `@Validator.IsOptional() @Validator.IsIn(['teacher', 'assistant']) @Validator.IsString()` |

## ClassWeeklyScheduleResponseDto

[ClassWeeklyScheduleResponseDto](../../src/modules/class-weekly-schedule/dto/class-weekly-schedule.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `classId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `weekday` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `startTime` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `endTime` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## ClassWeeklyScheduleListResponseDto

[ClassWeeklyScheduleListResponseDto](../../src/modules/class-weekly-schedule/dto/class-weekly-schedule.dto.ts#L19) — extends `extends PaginationResponseDto<ClassWeeklyScheduleResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `ClassWeeklyScheduleResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateClassWeeklyScheduleDto

[CreateClassWeeklyScheduleDto](../../src/modules/class-weekly-schedule/dto/create-class-weekly-schedule.dto.ts#L5).

| Field | Type | Validator / transformation |
|---|---|---|
| `classId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `weekday` | `number` | `@Transformer.Type(() => Number) @Validator.IsInt() @Validator.Min(0) @Validator.IsNotEmpty()` |
| `startTime` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `endTime` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |

## UpdateClassWeeklyScheduleDto

[UpdateClassWeeklyScheduleDto](../../src/modules/class-weekly-schedule/dto/create-class-weekly-schedule.dto.ts#L29) — extends `extends PartialType( CreateClassWeeklyScheduleDto, )`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetClassWeeklyScheduleDto

[GetClassWeeklyScheduleDto](../../src/modules/class-weekly-schedule/dto/get-class-weekly-schedule.dto.ts#L6) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `classId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `weekday?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsInt() @Validator.Min(0)` |
| `startTime?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `endTime?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |

## CourseResponseDto

[CourseResponseDto](../../src/modules/course/dto/course.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `code` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `name` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `level?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `defaultTuitionFee` | `number \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `ageRange?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `duration?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `outputCertificate?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `orientation?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## CourseListResponseDto

[CourseListResponseDto](../../src/modules/course/dto/course.dto.ts#L34) — extends `extends PaginationResponseDto<CourseResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `CourseResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateCourseDto

[CreateCourseDto](../../src/modules/course/dto/create-course.dto.ts#L5).

| Field | Type | Validator / transformation |
|---|---|---|
| `code` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `name` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `level?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `defaultTuitionFee?` | `number \| null` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0) @Validator.IsNotEmpty()` |
| `ageRange?` | `string \| null` | `@Validator.IsOptional() @Validator.IsString()` |
| `duration?` | `string \| null` | `@Validator.IsOptional() @Validator.IsString()` |
| `outputCertificate?` | `string \| null` | `@Validator.IsOptional() @Validator.IsString()` |
| `orientation?` | `string \| null` | `@Validator.IsOptional() @Validator.IsString()` |
| `status` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |

## UpdateCourseDto

[UpdateCourseDto](../../src/modules/course/dto/create-course.dto.ts#L55) — extends `extends PartialType(CreateCourseDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetCourseDto

[GetCourseDto](../../src/modules/course/dto/get-course.dto.ts#L6) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `code?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `name?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `level?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `defaultTuitionFee?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0)` |
| `status?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |

## DashboardSummaryDto

[DashboardSummaryDto](../../src/modules/dashboard/dto/admin-dashboard.dto.ts#L3).

| Field | Type | Validator / transformation |
|---|---|---|
| `activeStudents` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `newStudents` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `activeClasses` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `teachers` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `monthlyRevenue` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `tuitionDebt` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `attendanceRate` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `unmarkedHomework` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `todayClasses` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `conversionRate` | `number` | `Không có validator cục bộ; xem base/inferred usage` |

## RevenuePointDto

[RevenuePointDto](../../src/modules/dashboard/dto/admin-dashboard.dto.ts#L16).

| Field | Type | Validator / transformation |
|---|---|---|
| `label` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `revenue` | `number` | `Không có validator cục bộ; xem base/inferred usage` |

## FunnelPointDto

[FunnelPointDto](../../src/modules/dashboard/dto/admin-dashboard.dto.ts#L21).

| Field | Type | Validator / transformation |
|---|---|---|
| `stage` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `label` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `value` | `number` | `Không có validator cục bộ; xem base/inferred usage` |

## DistributionPointDto

[DistributionPointDto](../../src/modules/dashboard/dto/admin-dashboard.dto.ts#L27).

| Field | Type | Validator / transformation |
|---|---|---|
| `name` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `value` | `number` | `Không có validator cục bộ; xem base/inferred usage` |

## BranchDistributionPointDto

[BranchDistributionPointDto](../../src/modules/dashboard/dto/admin-dashboard.dto.ts#L32) — extends `extends DistributionPointDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `id` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## StudentDistributionDto

[StudentDistributionDto](../../src/modules/dashboard/dto/admin-dashboard.dto.ts#L36).

| Field | Type | Validator / transformation |
|---|---|---|
| `levels` | `DistributionPointDto[]` | `Không có validator cục bộ; xem base/inferred usage` |
| `ages` | `DistributionPointDto[]` | `Không có validator cục bộ; xem base/inferred usage` |
| `branches` | `BranchDistributionPointDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## ClassStatusPointDto

[ClassStatusPointDto](../../src/modules/dashboard/dto/admin-dashboard.dto.ts#L47).

| Field | Type | Validator / transformation |
|---|---|---|
| `status` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `value` | `number` | `Không có validator cục bộ; xem base/inferred usage` |

## TodayWidgetDto

[TodayWidgetDto](../../src/modules/dashboard/dto/admin-dashboard.dto.ts#L52).

| Field | Type | Validator / transformation |
|---|---|---|
| `type` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `value` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `note` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## AdminDashboardResponseDto

[AdminDashboardResponseDto](../../src/modules/dashboard/dto/admin-dashboard.dto.ts#L58).

| Field | Type | Validator / transformation |
|---|---|---|
| `summary` | `DashboardSummaryDto` | `Không có validator cục bộ; xem base/inferred usage` |
| `revenueSeries` | `RevenuePointDto[]` | `Không có validator cục bộ; xem base/inferred usage` |
| `admissionFunnel` | `FunnelPointDto[]` | `Không có validator cục bộ; xem base/inferred usage` |
| `studentDistribution` | `StudentDistributionDto` | `Không có validator cục bộ; xem base/inferred usage` |
| `classStatus` | `ClassStatusPointDto[]` | `Không có validator cục bộ; xem base/inferred usage` |
| `todayWidgets` | `TodayWidgetDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## GetCrmDashboardDto

[GetCrmDashboardDto](../../src/modules/dashboard/dto/crm-dashboard.dto.ts#L5).

| Field | Type | Validator / transformation |
|---|---|---|
| `saleUserId?` | `string` | `@IsOptional() @IsUUID()` |
| `branchId?` | `string` | `@IsOptional() @IsUUID()` |
| `page` | `inferred` | `@Type(() => Number) @IsInt() @Min(1)` |
| `size` | `inferred` | `@Type(() => Number) @IsInt() @Min(1) @Max(100)` |

## GetOverviewDashboardDto

[GetOverviewDashboardDto](../../src/modules/dashboard/dto/overview-dashboard.dto.ts#L13).

| Field | Type | Validator / transformation |
|---|---|---|
| `branchId` | `string` | `@IsUUID()` |
| `date` | `string` | `@IsDateString({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}$/)` |
| `timezone` | `inferred` | `@IsTimeZone()` |
| `chartMonths` | `inferred` | `@Type(() => Number) @IsInt() @Min(1) @Max(24)` |
| `listLimit` | `inferred` | `@Type(() => Number) @IsInt() @Min(1) @Max(20)` |

## ValueIncreaseDto

[ValueIncreaseDto](../../src/modules/dashboard/dto/overview-dashboard.dto.ts#L42).

| Field | Type | Validator / transformation |
|---|---|---|
| `value` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `todayIncrease` | `number` | `Không có validator cục bộ; xem base/inferred usage` |

## TodayAppointmentsSummaryDto

[TodayAppointmentsSummaryDto](../../src/modules/dashboard/dto/overview-dashboard.dto.ts#L50).

| Field | Type | Validator / transformation |
|---|---|---|
| `value` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `placementTestCount` | `number` | `Không có validator cục bộ; xem base/inferred usage` |

## PendingTasksSummaryDto

[PendingTasksSummaryDto](../../src/modules/dashboard/dto/overview-dashboard.dto.ts#L58).

| Field | Type | Validator / transformation |
|---|---|---|
| `value` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `overdueCount` | `number` | `Không có validator cục bộ; xem base/inferred usage` |

## OverviewSummaryDto

[OverviewSummaryDto](../../src/modules/dashboard/dto/overview-dashboard.dto.ts#L66).

| Field | Type | Validator / transformation |
|---|---|---|
| `calledCandidates` | `ValueIncreaseDto` | `Không có validator cục bộ; xem base/inferred usage` |
| `newCandidates` | `ValueIncreaseDto` | `Không có validator cục bộ; xem base/inferred usage` |
| `todayAppointments` | `TodayAppointmentsSummaryDto` | `Không có validator cục bộ; xem base/inferred usage` |
| `pendingTasks` | `PendingTasksSummaryDto` | `Không có validator cục bộ; xem base/inferred usage` |

## CalledCandidatesChartItemDto

[CalledCandidatesChartItemDto](../../src/modules/dashboard/dto/overview-dashboard.dto.ts#L80).

| Field | Type | Validator / transformation |
|---|---|---|
| `month` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `value` | `number` | `Không có validator cục bộ; xem base/inferred usage` |

## DashboardTaskDto

[DashboardTaskDto](../../src/modules/dashboard/dto/overview-dashboard.dto.ts#L88).

| Field | Type | Validator / transformation |
|---|---|---|
| `id` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `content` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `completed` | `boolean` | `Không có validator cục bộ; xem base/inferred usage` |
| `overdue` | `boolean` | `Không có validator cục bộ; xem base/inferred usage` |
| `dueAt` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## DashboardAppointmentDto

[DashboardAppointmentDto](../../src/modules/dashboard/dto/overview-dashboard.dto.ts#L105).

| Field | Type | Validator / transformation |
|---|---|---|
| `id` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `candidateId` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `customer` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `phone` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `scheduledAt` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `type` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `room` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## DashboardNewCandidateDto

[DashboardNewCandidateDto](../../src/modules/dashboard/dto/overview-dashboard.dto.ts#L131).

| Field | Type | Validator / transformation |
|---|---|---|
| `id` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `name` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `source` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `nextAction` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `createdAt` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## OverviewDashboardResponseDto

[OverviewDashboardResponseDto](../../src/modules/dashboard/dto/overview-dashboard.dto.ts#L151).

| Field | Type | Validator / transformation |
|---|---|---|
| `summary` | `OverviewSummaryDto` | `Không có validator cục bộ; xem base/inferred usage` |
| `calledCandidatesChart` | `CalledCandidatesChartItemDto[]` | `Không có validator cục bộ; xem base/inferred usage` |
| `todayTasks` | `DashboardTaskDto[]` | `Không có validator cục bộ; xem base/inferred usage` |
| `todayAppointments` | `DashboardAppointmentDto[]` | `Không có validator cục bộ; xem base/inferred usage` |
| `newCandidates` | `DashboardNewCandidateDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateDebtScheduleDto

[CreateDebtScheduleDto](../../src/modules/debt-schedule/dto/create-debt-schedule.dto.ts#L6).

| Field | Type | Validator / transformation |
|---|---|---|
| `transactionId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `amount` | `number` | `@Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0) @Validator.IsNotEmpty()` |
| `dueDate` | `string` | `@Validator.IsDateString() @Validator.IsNotEmpty()` |
| `status` | `DebtScheduleStatus` | `@Validator.IsEnum(DebtScheduleStatus) @Validator.IsNotEmpty()` |
| `note?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |

## UpdateDebtScheduleDto

[UpdateDebtScheduleDto](../../src/modules/debt-schedule/dto/create-debt-schedule.dto.ts#L39) — extends `extends PartialType(CreateDebtScheduleDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## DebtScheduleResponseDto

[DebtScheduleResponseDto](../../src/modules/debt-schedule/dto/debt-schedule.dto.ts#L6) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `transactionId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `amount` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `dueDate` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `DebtScheduleStatus` | `Không có validator cục bộ; xem base/inferred usage` |
| `note?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |

## DebtScheduleListResponseDto

[DebtScheduleListResponseDto](../../src/modules/debt-schedule/dto/debt-schedule.dto.ts#L27) — extends `extends PaginationResponseDto<DebtScheduleResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `DebtScheduleResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## GetDebtScheduleDto

[GetDebtScheduleDto](../../src/modules/debt-schedule/dto/get-debt-schedule.dto.ts#L7) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `transactionId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `amount?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0)` |
| `dueDate?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `status?` | `DebtScheduleStatus` | `@Validator.IsOptional() @Validator.IsEnum(DebtScheduleStatus)` |

## CreateDepartmentDto

[CreateDepartmentDto](../../src/modules/department/dto/create-department.dto.ts#L4).

| Field | Type | Validator / transformation |
|---|---|---|
| `code` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `name` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `status` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |

## UpdateDepartmentDto

[UpdateDepartmentDto](../../src/modules/department/dto/create-department.dto.ts#L21) — extends `extends PartialType(CreateDepartmentDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## DepartmentResponseDto

[DepartmentResponseDto](../../src/modules/department/dto/department.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `code` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `name` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## DepartmentListResponseDto

[DepartmentListResponseDto](../../src/modules/department/dto/department.dto.ts#L16) — extends `extends PaginationResponseDto<DepartmentResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `DepartmentResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## GetDepartmentDto

[GetDepartmentDto](../../src/modules/department/dto/get-department.dto.ts#L5) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `code?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `name?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `status?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |

## CreateDocumentDto

[CreateDocumentDto](../../src/modules/document/dto/create-document.dto.ts#L4).

| Field | Type | Validator / transformation |
|---|---|---|
| `fileId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `title` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `type` | `string` | `@Validator.IsIn(['docx', 'pdf', 'pptx', 'xlsx', 'other']) @Validator.IsString() @Validator.IsNotEmpty()` |
| `ownerId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |

## UpdateDocumentDto

[UpdateDocumentDto](../../src/modules/document/dto/create-document.dto.ts#L31) — extends `extends PartialType(CreateDocumentDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## DocumentResponseDto

[DocumentResponseDto](../../src/modules/document/dto/document.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `fileId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `title` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `type` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `ownerId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## DocumentListResponseDto

[DocumentListResponseDto](../../src/modules/document/dto/document.dto.ts#L23) — extends `extends PaginationResponseDto<DocumentResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `DocumentResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## GetDocumentDto

[GetDocumentDto](../../src/modules/document/dto/get-document.dto.ts#L5) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `fileId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `title?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `type?` | `string` | `@Validator.IsOptional() @Validator.IsIn(['docx', 'pdf', 'pptx', 'xlsx', 'other']) @Validator.IsString()` |
| `ownerId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |

## CreateEnrollmentDto

[CreateEnrollmentDto](../../src/modules/enrollment/dto/create-enrollment.dto.ts#L5).

| Field | Type | Validator / transformation |
|---|---|---|
| `studentId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `classId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `enrolledAt` | `string` | `@Validator.IsDateString() @Validator.IsNotEmpty()` |
| `endedAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `status` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `reason?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `isCurrent?` | `boolean` | `@Validator.IsOptional() @Transformer.Transform(({ value }: { value: unknown }): unknown => value === 'true' ? true : value === 'false' ? false : value, ) @Validator.IsBoolean()` |

## UpdateEnrollmentDto

[UpdateEnrollmentDto](../../src/modules/enrollment/dto/create-enrollment.dto.ts#L45) — extends `extends PartialType(CreateEnrollmentDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## EnrollmentResponseDto

[EnrollmentResponseDto](../../src/modules/enrollment/dto/enrollment.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `expiresAt?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `studentId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `classId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `enrolledAt` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `endedAt?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `reason?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `isCurrent` | `boolean` | `Không có validator cục bộ; xem base/inferred usage` |

## EnrollmentListResponseDto

[EnrollmentListResponseDto](../../src/modules/enrollment/dto/enrollment.dto.ts#L35) — extends `extends PaginationResponseDto<EnrollmentResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `EnrollmentResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## GetEnrollmentDto

[GetEnrollmentDto](../../src/modules/enrollment/dto/get-enrollment.dto.ts#L6) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `studentId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `classId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `enrolledAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `endedAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `status?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `isCurrent?` | `boolean` | `@Validator.IsOptional() @Transformer.Transform(({ value }: { value: unknown }): unknown => value === 'true' ? true : value === 'false' ? false : value, ) @Validator.IsBoolean()` |

## CreateFileObjectDto

[CreateFileObjectDto](../../src/modules/file-object/dto/create-file-object.dto.ts#L5).

| Field | Type | Validator / transformation |
|---|---|---|
| `fileName` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `mimeType` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `sizeBytes` | `number` | `@Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0) @Validator.IsNotEmpty()` |
| `storageKey` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `uploadedBy` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |

## UpdateFileObjectDto

[UpdateFileObjectDto](../../src/modules/file-object/dto/create-file-object.dto.ts#L34) — extends `extends PartialType(CreateFileObjectDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## FileObjectResponseDto

[FileObjectResponseDto](../../src/modules/file-object/dto/file-object.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `fileName` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `mimeType` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `sizeBytes` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `storageKey` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `uploadedBy` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## FileObjectListResponseDto

[FileObjectListResponseDto](../../src/modules/file-object/dto/file-object.dto.ts#L22) — extends `extends PaginationResponseDto<FileObjectResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `FileObjectResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## GetFileObjectDto

[GetFileObjectDto](../../src/modules/file-object/dto/get-file-object.dto.ts#L6) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `fileName?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `mimeType?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `sizeBytes?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0)` |
| `uploadedBy?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |

## CreateFinanceTransactionDto

[CreateFinanceTransactionDto](../../src/modules/finance-transaction/dto/create-finance-transaction.dto.ts#L6).

| Field | Type | Validator / transformation |
|---|---|---|
| `code` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `studentId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `classId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `branchId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `tuitionFee` | `number` | `@Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0) @Validator.IsNotEmpty()` |
| `status` | `FinanceTransactionStatus` | `@Validator.IsEnum(FinanceTransactionStatus) @Validator.IsNotEmpty()` |
| `dueDate` | `string` | `@Validator.IsDateString() @Validator.IsNotEmpty()` |
| `collectorId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `note?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |

## UpdateFinanceTransactionDto

[UpdateFinanceTransactionDto](../../src/modules/finance-transaction/dto/create-finance-transaction.dto.ts#L59) — extends `extends PartialType( CreateFinanceTransactionDto, )`.

| Field | Type | Validator / transformation |
|---|---|---|

## FinanceTransactionResponseDto

[FinanceTransactionResponseDto](../../src/modules/finance-transaction/dto/finance-transaction.dto.ts#L6) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `code` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `studentId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `classId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `branchId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `tuitionFee` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `promotionAmount` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `voucherAmount` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `discountAmount` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `scholarshipAmount` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `payableAmount` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `paidAmount` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `refundedAmount` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `debtAmount` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `FinanceTransactionStatus` | `Không có validator cục bộ; xem base/inferred usage` |
| `dueDate` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `collectorId?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `note?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |

## FinanceTransactionListResponseDto

[FinanceTransactionListResponseDto](../../src/modules/finance-transaction/dto/finance-transaction.dto.ts#L63) — extends `extends PaginationResponseDto<FinanceTransactionResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `FinanceTransactionResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## GetFinanceTransactionDto

[GetFinanceTransactionDto](../../src/modules/finance-transaction/dto/get-finance-transaction.dto.ts#L7) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `code?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `studentId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `classId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `branchId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `tuitionFee?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0)` |
| `promotionAmount?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0)` |
| `voucherAmount?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0)` |
| `discountAmount?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0)` |
| `scholarshipAmount?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0)` |
| `payableAmount?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0)` |
| `paidAmount?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0)` |
| `refundedAmount?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0)` |
| `debtAmount?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0)` |
| `status?` | `FinanceTransactionStatus` | `@Validator.IsOptional() @Validator.IsEnum(FinanceTransactionStatus)` |
| `dueDate?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `collectorId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |

## CreateHomeworkDto

[CreateHomeworkDto](../../src/modules/homework/dto/create-homework.dto.ts#L5).

| Field | Type | Validator / transformation |
|---|---|---|
| `classId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `scheduleId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `title` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `deadline` | `string` | `@Validator.IsDateString() @Validator.IsNotEmpty()` |
| `status` | `HomeworkStatus` | `@Validator.IsEnum(HomeworkStatus) @Validator.IsNotEmpty()` |
| `note?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |

## UpdateHomeworkDto

[UpdateHomeworkDto](../../src/modules/homework/dto/create-homework.dto.ts#L41) — extends `extends PartialType(CreateHomeworkDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetHomeworkDto

[GetHomeworkDto](../../src/modules/homework/dto/get-homework.dto.ts#L6) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `classId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `scheduleId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `title?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `deadline?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `status?` | `HomeworkStatus` | `@Validator.IsOptional() @Validator.IsEnum(HomeworkStatus)` |

## HomeworkResponseDto

[HomeworkResponseDto](../../src/modules/homework/dto/homework.dto.ts#L6) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `classId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `scheduleId?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `title` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `deadline` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `HomeworkStatus` | `Không có validator cục bộ; xem base/inferred usage` |
| `note?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |

## HomeworkListResponseDto

[HomeworkListResponseDto](../../src/modules/homework/dto/homework.dto.ts#L30) — extends `extends PaginationResponseDto<HomeworkResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `HomeworkResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateHomeworkSubmissionDto

[CreateHomeworkSubmissionDto](../../src/modules/homework-submission/dto/create-homework-submission.dto.ts#L6).

| Field | Type | Validator / transformation |
|---|---|---|
| `homeworkId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `studentId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `status` | `HomeworkSubmissionStatus` | `@Validator.IsEnum(HomeworkSubmissionStatus) @Validator.IsNotEmpty()` |
| `submittedAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `score?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0)` |
| `maxScore?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0)` |
| `note?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `markedBy?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |

## UpdateHomeworkSubmissionDto

[UpdateHomeworkSubmissionDto](../../src/modules/homework-submission/dto/create-homework-submission.dto.ts#L56) — extends `extends PartialType( CreateHomeworkSubmissionDto, )`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetHomeworkSubmissionDto

[GetHomeworkSubmissionDto](../../src/modules/homework-submission/dto/get-homework-submission.dto.ts#L7) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `homeworkId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `studentId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `status?` | `HomeworkSubmissionStatus` | `@Validator.IsOptional() @Validator.IsEnum(HomeworkSubmissionStatus)` |
| `submittedAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `score?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0)` |
| `maxScore?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0)` |
| `markedBy?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |

## HomeworkSubmissionResponseDto

[HomeworkSubmissionResponseDto](../../src/modules/homework-submission/dto/homework-submission.dto.ts#L6) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `homeworkId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `studentId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `HomeworkSubmissionStatus` | `Không có validator cục bộ; xem base/inferred usage` |
| `submittedAt?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `score?` | `number \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `maxScore?` | `number \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `note?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `markedBy?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |

## HomeworkSubmissionListResponseDto

[HomeworkSubmissionListResponseDto](../../src/modules/homework-submission/dto/homework-submission.dto.ts#L36) — extends `extends PaginationResponseDto<HomeworkSubmissionResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `HomeworkSubmissionResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## LibraryLessonDto

[LibraryLessonDto](../../src/modules/lesson-library/lesson-library.dto.ts#L16).

| Field | Type | Validator / transformation |
|---|---|---|
| `title` | `string` | `@IsString() @MaxLength(300)` |
| `description?` | `string` | `@IsOptional() @IsString() @MaxLength(20000)` |
| `subject?` | `string` | `@IsOptional() @IsString() @MaxLength(200)` |
| `grade?` | `string` | `@IsOptional() @IsString() @MaxLength(100)` |
| `topic?` | `string` | `@IsOptional() @IsString() @MaxLength(200)` |
| `status` | `string` | `@IsIn(['draft', 'published', 'archived'])` |
| `classIds` | `string[]` | `@IsArray() @ArrayUnique() @ArrayMaxSize(500) @IsUUID('4', { each: true })` |
| `audiences` | `string[]` | `@IsArray() @ArrayUnique() @ArrayMaxSize(2) @IsIn(['TEACHER', 'STUDENT'], { each: true })` |

## LibraryLinkDto

[LibraryLinkDto](../../src/modules/lesson-library/lesson-library.dto.ts#L34).

| Field | Type | Validator / transformation |
|---|---|---|
| `name` | `string` | `@IsString() @MaxLength(300)` |
| `url` | `string` | `@IsString() @MaxLength(4000)` |

## LibraryQueryDto

[LibraryQueryDto](../../src/modules/lesson-library/lesson-library.dto.ts#L38).

| Field | Type | Validator / transformation |
|---|---|---|
| `page` | `inferred` | `@IsOptional() @Type(() => Number) @IsInt() @Min(1)` |
| `size` | `inferred` | `@IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)` |
| `search?` | `string` | `@IsOptional() @IsString() @MaxLength(200)` |
| `subject?` | `string` | `@IsOptional() @IsString() @MaxLength(200)` |
| `grade?` | `string` | `@IsOptional() @IsString() @MaxLength(100)` |
| `status?` | `string` | `@IsOptional() @IsIn(['draft', 'published', 'archived'])` |

## ClassroomPermissionsDto

[ClassroomPermissionsDto](../../src/modules/live-classroom/dto/live-classroom-response.dto.ts#L3).

| Field | Type | Validator / transformation |
|---|---|---|
| `canUseMic` | `boolean` | `Không có validator cục bộ; xem base/inferred usage` |
| `canUseCamera` | `boolean` | `Không có validator cục bộ; xem base/inferred usage` |
| `canShareScreen` | `boolean` | `Không có validator cục bộ; xem base/inferred usage` |
| `canWriteBoard` | `boolean` | `Không có validator cục bộ; xem base/inferred usage` |
| `canControlBoard` | `boolean` | `Không có validator cục bộ; xem base/inferred usage` |

## LiveClassroomJoinResponseDto

[LiveClassroomJoinResponseDto](../../src/modules/live-classroom/dto/live-classroom-response.dto.ts#L11).

| Field | Type | Validator / transformation |
|---|---|---|
| `serverUrl` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `room` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `scheduleId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `identity` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `displayName` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `role` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `isHost` | `boolean` | `Không có validator cục bộ; xem base/inferred usage` |
| `token` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `expiresAt` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `permissions` | `ClassroomPermissionsDto` | `Không có validator cục bộ; xem base/inferred usage` |

## ClassroomParticipantDto

[ClassroomParticipantDto](../../src/modules/live-classroom/dto/live-classroom-response.dto.ts#L25).

| Field | Type | Validator / transformation |
|---|---|---|
| `studentId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `identity` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `displayName` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `connected` | `boolean` | `Không có validator cục bộ; xem base/inferred usage` |
| `permissions` | `ClassroomPermissionsDto` | `Không có validator cục bộ; xem base/inferred usage` |

## KickParticipantResponseDto

[KickParticipantResponseDto](../../src/modules/live-classroom/dto/live-classroom-response.dto.ts#L34).

| Field | Type | Validator / transformation |
|---|---|---|
| `scheduleId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `identity` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `removed` | `boolean` | `Không có validator cục bộ; xem base/inferred usage` |

## OnlineScheduleQueryDto

[OnlineScheduleQueryDto](../../src/modules/live-classroom/dto/online-schedule-query.dto.ts#L4).

| Field | Type | Validator / transformation |
|---|---|---|
| `from?` | `string` | `@IsOptional() @IsDateString()` |
| `to?` | `string` | `@IsOptional() @IsDateString()` |

## ScheduleConfirmationResponseDto

[ScheduleConfirmationResponseDto](../../src/modules/live-classroom/dto/schedule-confirmation-response.dto.ts#L3).

| Field | Type | Validator / transformation |
|---|---|---|
| `scheduleId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `teacherConfirmedAt` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `teacherConfirmedBy` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `alreadyConfirmed` | `boolean` | `Không có validator cục bộ; xem base/inferred usage` |

## TeacherOnlineScheduleDto

[TeacherOnlineScheduleDto](../../src/modules/live-classroom/dto/schedule-confirmation-response.dto.ts#L11).

| Field | Type | Validator / transformation |
|---|---|---|
| `scheduleId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `classId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `className` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `courseName` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `physicalRoom` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `startAt` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `endAt` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `isConfirmed` | `boolean` | `Không có validator cục bộ; xem base/inferred usage` |
| `teacherConfirmedAt` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `meetingStarted` | `boolean` | `Không có validator cục bộ; xem base/inferred usage` |
| `canStart` | `boolean` | `Không có validator cục bộ; xem base/inferred usage` |
| `startReason` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |

## UpdateClassroomPermissionDto

[UpdateClassroomPermissionDto](../../src/modules/live-classroom/dto/update-classroom-permission.dto.ts#L4).

| Field | Type | Validator / transformation |
|---|---|---|
| `canUseMic?` | `boolean` | `@IsOptional() @IsBoolean()` |
| `canUseCamera?` | `boolean` | `@IsOptional() @IsBoolean()` |
| `canShareScreen?` | `boolean` | `@IsOptional() @IsBoolean()` |
| `canWriteBoard?` | `boolean` | `@IsOptional() @IsBoolean()` |
| `canControlBoard?` | `boolean` | `@IsOptional() @IsBoolean()` |

## CreateManualDiscountDto

[CreateManualDiscountDto](../../src/modules/manual-discount/dto/create-manual-discount.dto.ts#L5).

| Field | Type | Validator / transformation |
|---|---|---|
| `transactionId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `amount` | `number` | `@Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0) @Validator.IsNotEmpty()` |
| `reason` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `approvedBy` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |

## UpdateManualDiscountDto

[UpdateManualDiscountDto](../../src/modules/manual-discount/dto/create-manual-discount.dto.ts#L29) — extends `extends PartialType( CreateManualDiscountDto, )`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetManualDiscountDto

[GetManualDiscountDto](../../src/modules/manual-discount/dto/get-manual-discount.dto.ts#L6) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `transactionId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `amount?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0)` |
| `approvedBy?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |

## ManualDiscountResponseDto

[ManualDiscountResponseDto](../../src/modules/manual-discount/dto/manual-discount.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `transactionId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `amount` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `reason` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `approvedBy` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## ManualDiscountListResponseDto

[ManualDiscountListResponseDto](../../src/modules/manual-discount/dto/manual-discount.dto.ts#L19) — extends `extends PaginationResponseDto<ManualDiscountResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `ManualDiscountResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateMessageChannelDto

[CreateMessageChannelDto](../../src/modules/message-channel/dto/create-message-channel.dto.ts#L4).

| Field | Type | Validator / transformation |
|---|---|---|
| `messageJobId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `channel` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `status` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |

## UpdateMessageChannelDto

[UpdateMessageChannelDto](../../src/modules/message-channel/dto/create-message-channel.dto.ts#L21) — extends `extends PartialType( CreateMessageChannelDto, )`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetMessageChannelDto

[GetMessageChannelDto](../../src/modules/message-channel/dto/get-message-channel.dto.ts#L5) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `messageJobId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `channel?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `status?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |

## MessageChannelResponseDto

[MessageChannelResponseDto](../../src/modules/message-channel/dto/message-channel.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `messageJobId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `channel` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## MessageChannelListResponseDto

[MessageChannelListResponseDto](../../src/modules/message-channel/dto/message-channel.dto.ts#L16) — extends `extends PaginationResponseDto<MessageChannelResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `MessageChannelResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateMessageJobDto

[CreateMessageJobDto](../../src/modules/message-job/dto/create-message-job.dto.ts#L6).

| Field | Type | Validator / transformation |
|---|---|---|
| `audience` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `title` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `content` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `status` | `MessageJobStatus` | `@Validator.IsEnum(MessageJobStatus) @Validator.IsNotEmpty()` |
| `recipientCount?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsInt() @Validator.Min(0)` |

## UpdateMessageJobDto

[UpdateMessageJobDto](../../src/modules/message-job/dto/create-message-job.dto.ts#L39) — extends `extends PartialType(CreateMessageJobDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetMessageJobDto

[GetMessageJobDto](../../src/modules/message-job/dto/get-message-job.dto.ts#L7) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `createdBy?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `audience?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `title?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `status?` | `MessageJobStatus` | `@Validator.IsOptional() @Validator.IsEnum(MessageJobStatus)` |
| `recipientCount?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsInt() @Validator.Min(0)` |

## MessageJobResponseDto

[MessageJobResponseDto](../../src/modules/message-job/dto/message-job.dto.ts#L6) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `audience` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `title` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `content` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `MessageJobStatus` | `Không có validator cục bộ; xem base/inferred usage` |
| `recipientCount` | `number` | `Không có validator cục bộ; xem base/inferred usage` |

## MessageJobListResponseDto

[MessageJobListResponseDto](../../src/modules/message-job/dto/message-job.dto.ts#L27) — extends `extends PaginationResponseDto<MessageJobResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `MessageJobResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateMessageRecipientDto

[CreateMessageRecipientDto](../../src/modules/message-recipient/dto/create-message-recipient.dto.ts#L5).

| Field | Type | Validator / transformation |
|---|---|---|
| `messageJobId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `recipientType` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `recipientId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `deliveryStatus` | `MessageDeliveryStatus` | `@Validator.IsEnum(MessageDeliveryStatus) @Validator.IsNotEmpty()` |
| `deliveredAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `errorMessage?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |

## UpdateMessageRecipientDto

[UpdateMessageRecipientDto](../../src/modules/message-recipient/dto/create-message-recipient.dto.ts#L41) — extends `extends PartialType( CreateMessageRecipientDto, )`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetMessageRecipientDto

[GetMessageRecipientDto](../../src/modules/message-recipient/dto/get-message-recipient.dto.ts#L6) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `messageJobId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `recipientType?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `recipientId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `deliveryStatus?` | `MessageDeliveryStatus` | `@Validator.IsOptional() @Validator.IsEnum(MessageDeliveryStatus)` |
| `deliveredAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |

## MessageRecipientResponseDto

[MessageRecipientResponseDto](../../src/modules/message-recipient/dto/message-recipient.dto.ts#L6) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `messageJobId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `recipientType` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `recipientId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `deliveryStatus` | `MessageDeliveryStatus` | `Không có validator cục bộ; xem base/inferred usage` |
| `deliveredAt?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `errorMessage?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |

## MessageRecipientListResponseDto

[MessageRecipientListResponseDto](../../src/modules/message-recipient/dto/message-recipient.dto.ts#L30) — extends `extends PaginationResponseDto<MessageRecipientResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `MessageRecipientResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateNotificationDto

[CreateNotificationDto](../../src/modules/notification/dto/create-notification.dto.ts#L4).

| Field | Type | Validator / transformation |
|---|---|---|
| `userId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `type` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `title` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `content` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `targetPath?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `readAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |

## UpdateNotificationDto

[UpdateNotificationDto](../../src/modules/notification/dto/create-notification.dto.ts#L36) — extends `extends PartialType(CreateNotificationDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetNotificationDto

[GetNotificationDto](../../src/modules/notification/dto/get-notification.dto.ts#L5) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `userId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `type?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `title?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `readAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |

## NotificationResponseDto

[NotificationResponseDto](../../src/modules/notification/dto/notification.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `userId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `type` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `title` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `content` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `targetPath?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `readAt?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |

## NotificationListResponseDto

[NotificationListResponseDto](../../src/modules/notification/dto/notification.dto.ts#L25) — extends `extends PaginationResponseDto<NotificationResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `NotificationResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreatePaymentDto

[CreatePaymentDto](../../src/modules/payment/dto/create-payment.dto.ts#L6).

| Field | Type | Validator / transformation |
|---|---|---|
| `transactionId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `amount` | `number` | `@Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0) @Validator.IsNotEmpty()` |
| `method` | `string` | `@Validator.IsIn(['qr', 'cash', 'transfer', 'card']) @Validator.IsString() @Validator.IsNotEmpty()` |
| `paidAt` | `string` | `@Validator.IsDateString() @Validator.IsNotEmpty()` |
| `externalReference?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `status` | `PaymentStatus` | `@Validator.IsEnum(PaymentStatus) @Validator.IsNotEmpty()` |
| `collectorId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `note?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |

## UpdatePaymentDto

[UpdatePaymentDto](../../src/modules/payment/dto/create-payment.dto.ts#L59) — extends `extends PartialType(CreatePaymentDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetPaymentDto

[GetPaymentDto](../../src/modules/payment/dto/get-payment.dto.ts#L7) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `transactionId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `amount?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0)` |
| `method?` | `string` | `@Validator.IsOptional() @Validator.IsIn(['qr', 'cash', 'transfer', 'card']) @Validator.IsString()` |
| `paidAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `externalReference?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `status?` | `PaymentStatus` | `@Validator.IsOptional() @Validator.IsEnum(PaymentStatus)` |
| `collectorId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |

## PaymentResponseDto

[PaymentResponseDto](../../src/modules/payment/dto/payment.dto.ts#L6) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `transactionId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `amount` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `method` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `paidAt` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `externalReference?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `PaymentStatus` | `Không có validator cục bộ; xem base/inferred usage` |
| `collectorId?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `note?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |

## PaymentListResponseDto

[PaymentListResponseDto](../../src/modules/payment/dto/payment.dto.ts#L40) — extends `extends PaginationResponseDto<PaymentResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `PaymentResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreatePermissionDto

[CreatePermissionDto](../../src/modules/permission/dto/create-permission.dto.ts#L4).

| Field | Type | Validator / transformation |
|---|---|---|
| `code` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `name` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |

## UpdatePermissionDto

[UpdatePermissionDto](../../src/modules/permission/dto/create-permission.dto.ts#L16) — extends `extends PartialType(CreatePermissionDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetPermissionDto

[GetPermissionDto](../../src/modules/permission/dto/get-permission.dto.ts#L5) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `code?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `name?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |

## PermissionResponseDto

[PermissionResponseDto](../../src/modules/permission/dto/permission.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `code` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `name` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## PermissionListResponseDto

[PermissionListResponseDto](../../src/modules/permission/dto/permission.dto.ts#L13) — extends `extends PaginationResponseDto<PermissionResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `PermissionResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## LessonPlanPairDto

[LessonPlanPairDto](../../src/modules/portal/lesson-plan.dto.ts#L17).

| Field | Type | Validator / transformation |
|---|---|---|
| `left` | `string` | `@IsString() @MaxLength(1000)` |
| `right` | `string` | `@IsString() @MaxLength(1000)` |

## ActivityLayoutDto

[ActivityLayoutDto](../../src/modules/portal/lesson-plan.dto.ts#L21).

| Field | Type | Validator / transformation |
|---|---|---|
| `x` | `number` | `@IsInt() @Min(0) @Max(1000)` |
| `y` | `number` | `@IsInt() @Min(0) @Max(700)` |
| `width` | `number` | `@IsInt() @Min(160) @Max(1000)` |
| `height` | `number` | `@IsInt() @Min(100) @Max(700)` |

## LessonPlanBlockDto

[LessonPlanBlockDto](../../src/modules/portal/lesson-plan.dto.ts#L27).

| Field | Type | Validator / transformation |
|---|---|---|
| `pageId?` | `string` | `@IsOptional() @IsUUID()` |
| `layout?` | `ActivityLayoutDto` | `@IsOptional() @ValidateNested() @Type(() => ActivityLayoutDto)` |
| `wheelTheme?` | `string` | `@IsOptional() @IsIn(['classic', 'show'])` |
| `id` | `string` | `@IsUUID()` |
| `type` | `string` | `@IsIn([ 'heading', 'text', 'image', 'video', 'quiz', 'matching', 'ordering', 'wheel', 'group-sort', 'open-box', 'memory', ])` |
| `title` | `string` | `@IsString() @MaxLength(200)` |
| `minutes` | `number` | `@IsInt() @Min(0) @Max(480)` |
| `body` | `string` | `@IsString() @MaxLength(10000)` |
| `url` | `string` | `@IsString() @MaxLength(4000)` |
| `options` | `string[]` | `@IsArray() @ArrayMaxSize(12) @IsString({ each: true }) @MaxLength(1000, { each: true })` |
| `answer` | `number` | `@IsInt() @Min(0) @Max(11)` |
| `pairs` | `LessonPlanPairDto[]` | `@IsArray() @ArrayMaxSize(12) @ValidateNested({ each: true }) @Type(() => LessonPlanPairDto)` |
| `sequence` | `string[]` | `@IsArray() @ArrayMaxSize(20) @IsString({ each: true }) @MaxLength(1000, { each: true })` |

## LessonPlanAppearanceDto

[LessonPlanAppearanceDto](../../src/modules/portal/lesson-plan.dto.ts#L71).

| Field | Type | Validator / transformation |
|---|---|---|
| `background` | `string` | `@IsIn(['paper', 'sky', 'mint', 'peach', 'night', 'image'])` |
| `backgroundImage` | `string` | `@IsString() @MaxLength(4000)` |
| `backgroundFileId?` | `string \| null` | `@IsOptional() @IsUUID()` |
| `opacity` | `number` | `@IsInt() @Min(0) @Max(100)` |
| `animation` | `string` | `@IsIn(['none', 'fade', 'slide', 'zoom'])` |
| `decorations` | `boolean` | `@IsBoolean()` |
| `mascot?` | `string` | `@IsOptional() @IsIn(['none', 'robot', 'cat', 'astronaut'])` |
| `mascotSide?` | `string` | `@IsOptional() @IsIn(['left', 'right'])` |
| `mascotMotion?` | `string` | `@IsOptional() @IsIn(['none', 'float', 'wave'])` |

## ElearningPageDto

[ElearningPageDto](../../src/modules/portal/lesson-plan.dto.ts#L84).

| Field | Type | Validator / transformation |
|---|---|---|
| `id` | `string` | `@IsUUID()` |
| `title` | `string` | `@IsString() @MaxLength(200)` |

## ElearningPublishDto

[ElearningPublishDto](../../src/modules/portal/lesson-plan.dto.ts#L88).

| Field | Type | Validator / transformation |
|---|---|---|
| `revision` | `number` | `@IsInt() @Min(1)` |

## ElearningVisitDto

[ElearningVisitDto](../../src/modules/portal/lesson-plan.dto.ts#L91).

| Field | Type | Validator / transformation |
|---|---|---|
| `version` | `number` | `@IsInt() @Min(1)` |
| `pageId` | `string` | `@IsUUID()` |

## LessonAnswerDto

[LessonAnswerDto](../../src/modules/portal/lesson-plan.dto.ts#L95).

| Field | Type | Validator / transformation |
|---|---|---|
| `revision` | `number` | `@IsInt() @Min(1)` |
| `blockId` | `string` | `@IsUUID()` |
| `values` | `number[]` | `@IsArray() @ArrayMaxSize(20) @IsInt({ each: true }) @Min(0, { each: true }) @Max(19, { each: true })` |

## LessonPlanDto

[LessonPlanDto](../../src/modules/portal/lesson-plan.dto.ts#L105).

| Field | Type | Validator / transformation |
|---|---|---|
| `editorMode?` | `string` | `@IsOptional() @IsIn(['lesson', 'activity', 'elearning'])` |
| `pages?` | `ElearningPageDto[]` | `@IsOptional() @IsArray() @ArrayMaxSize(20) @ValidateNested({ each: true }) @Type(() => ElearningPageDto)` |
| `appearance?` | `LessonPlanAppearanceDto` | `@IsOptional() @ValidateNested() @Type(() => LessonPlanAppearanceDto)` |
| `classId?` | `string \| null` | `@Transform(({ value }: { value: unknown }) => (value === '' ? null : value)) @IsOptional() @IsUUID()` |
| `title` | `string` | `@IsString() @MaxLength(300)` |
| `subject` | `string` | `@IsString() @MaxLength(200)` |
| `grade` | `string` | `@IsString() @MaxLength(100)` |
| `duration` | `number` | `@IsInt() @Min(5) @Max(480)` |
| `teachingDate?` | `string` | `@IsOptional() @IsString() @MaxLength(10)` |
| `status` | `string` | `@IsIn(['draft', 'ready'])` |
| `blocks` | `LessonPlanBlockDto[]` | `@IsArray() @ArrayMaxSize(100) @ValidateNested({ each: true }) @Type(() => LessonPlanBlockDto)` |
| `revision` | `number` | `@IsInt() @Min(0)` |

## PortalRecordDto

[PortalRecordDto](../../src/modules/portal/portal.dto.ts#L15).

| Field | Type | Validator / transformation |
|---|---|---|
| `classId` | `string` | `@IsUUID()` |
| `kind` | `string` | `@IsIn([ 'lesson', 'quiz', 'exam', 'discussion', 'report', 'feedback', 'material', ])` |
| `ownerId?` | `string` | `@IsOptional() @IsUUID()` |
| `parentId?` | `string` | `@IsOptional() @IsUUID()` |
| `content` | `Record<string, unknown>` | `@IsObject()` |

## PortalHomeworkDto

[PortalHomeworkDto](../../src/modules/portal/portal.dto.ts#L31).

| Field | Type | Validator / transformation |
|---|---|---|
| `classId` | `string` | `@IsUUID()` |
| `title` | `string` | `@IsString() @MaxLength(300)` |
| `deadline` | `string` | `@IsString()` |
| `note?` | `string` | `@IsOptional() @IsString() @MaxLength(20000)` |

## PortalSubmissionDto

[PortalSubmissionDto](../../src/modules/portal/portal.dto.ts#L37).

| Field | Type | Validator / transformation |
|---|---|---|
| `fileIds` | `string[]` | `@IsArray() @IsUUID('4', { each: true })` |
| `note` | `string` | `@IsString() @MaxLength(20000)` |

## PortalGradeDto

[PortalGradeDto](../../src/modules/portal/portal.dto.ts#L41).

| Field | Type | Validator / transformation |
|---|---|---|
| `score` | `number` | `@IsInt() @Min(0) @Max(100)` |
| `note` | `string` | `@IsString() @MaxLength(20000)` |
| `returned` | `boolean` | `@IsBoolean()` |

## PortalAttendanceDto

[PortalAttendanceDto](../../src/modules/portal/portal.dto.ts#L46).

| Field | Type | Validator / transformation |
|---|---|---|
| `studentId` | `string` | `@IsUUID()` |
| `status` | `string` | `@IsIn(['present', 'late', 'excused', 'absent'])` |

## PortalAnswersDto

[PortalAnswersDto](../../src/modules/portal/portal.dto.ts#L50).

| Field | Type | Validator / transformation |
|---|---|---|
| `answers` | `number[]` | `@IsArray() @IsInt({ each: true })` |

## PortalProgressDto

[PortalProgressDto](../../src/modules/portal/portal.dto.ts#L53).

| Field | Type | Validator / transformation |
|---|---|---|
| `percent` | `number` | `@IsInt() @Min(0) @Max(100)` |

## CreatePositionDto

[CreatePositionDto](../../src/modules/position/dto/create-position.dto.ts#L4).

| Field | Type | Validator / transformation |
|---|---|---|
| `code` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `name` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `status` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |

## UpdatePositionDto

[UpdatePositionDto](../../src/modules/position/dto/create-position.dto.ts#L21) — extends `extends PartialType(CreatePositionDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetPositionDto

[GetPositionDto](../../src/modules/position/dto/get-position.dto.ts#L5) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `code?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `name?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `status?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |

## PositionResponseDto

[PositionResponseDto](../../src/modules/position/dto/position.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `code` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `name` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## PositionListResponseDto

[PositionListResponseDto](../../src/modules/position/dto/position.dto.ts#L16) — extends `extends PaginationResponseDto<PositionResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `PositionResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreatePotentialCandidateDto

[CreatePotentialCandidateDto](../../src/modules/potential-candidate/dto/create-potential-candidate.dto.ts#L7).

| Field | Type | Validator / transformation |
|---|---|---|
| `assignedSaleUserId?` | `string \| null` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `name` | `string` | `@Validator.IsString() @Validator.IsNotEmpty() @Validator.MaxLength(150)` |
| `gender` | `(typeof GENDERS)[number]` | `@Validator.IsIn(GENDERS)` |
| `birthDate?` | `string` | `@Validator.IsOptional() @Validator.IsDateString({ strict: true }) @Validator.Matches(/^\d{4}-\d{2}-\d{2}$/)` |
| `birthYear?` | `number` | `@Validator.IsOptional() @Validator.IsInt() @Validator.Min(1900) @Validator.Max(new Date().getFullYear())` |
| `phone?` | `string` | `@Validator.IsOptional() @Validator.IsString() @Validator.MaxLength(30)` |
| `email?` | `string` | `@Validator.IsOptional() @Validator.IsEmail() @Validator.MaxLength(255)` |
| `school?` | `string` | `@Validator.IsOptional() @Validator.IsString() @Validator.MaxLength(255)` |
| `className?` | `string` | `@Validator.IsOptional() @Validator.IsString() @Validator.MaxLength(50)` |
| `address?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `fatherName?` | `string` | `@Validator.IsOptional() @Validator.IsString() @Validator.MaxLength(150)` |
| `fatherPhone?` | `string` | `@Validator.IsOptional() @Validator.IsString() @Validator.MaxLength(30)` |
| `motherName?` | `string` | `@Validator.IsOptional() @Validator.IsString() @Validator.MaxLength(150)` |
| `motherPhone?` | `string` | `@Validator.IsOptional() @Validator.IsString() @Validator.MaxLength(30)` |
| `parentInfo?` | `string` | `@Validator.IsOptional() @Validator.IsString() @Validator.MaxLength(150)` |
| `parentPhone?` | `string` | `@Validator.IsOptional() @Validator.IsString() @Validator.MaxLength(30)` |
| `primaryGuardian?` | `(typeof PRIMARY_GUARDIANS)[number]` | `@Validator.IsOptional() @Validator.IsIn(PRIMARY_GUARDIANS)` |
| `note?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |

## GetPotentialCandidateOptionsDto

[GetPotentialCandidateOptionsDto](../../src/modules/potential-candidate/dto/get-potential-candidate-options.dto.ts#L5).

| Field | Type | Validator / transformation |
|---|---|---|
| `branchId` | `string` | `@Validator.IsUUID()` |
| `q?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `limit` | `inferred` | `@Type(() => Number) @Validator.IsInt() @Validator.Min(1) @Validator.Max(100)` |

## GetPotentialCandidateDto

[GetPotentialCandidateDto](../../src/modules/potential-candidate/dto/get-potential-candidate.dto.ts#L17).

| Field | Type | Validator / transformation |
|---|---|---|
| `page` | `inferred` | `@Type(() => Number) @IsInt() @Min(1)` |
| `pageSize` | `inferred` | `@Type(() => Number) @IsInt() @Min(1) @Max(100)` |
| `sortBy` | `(typeof POTENTIAL_CANDIDATE_SORT_FIELDS)[number]` | `@IsOptional() @IsIn(POTENTIAL_CANDIDATE_SORT_FIELDS)` |
| `sortOrder` | `SortOrder` | `@IsOptional() @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.toLowerCase() : value, ) @IsEnum(SortOrder)` |

## PotentialCandidateSummaryResponseDto

[PotentialCandidateSummaryResponseDto](../../src/modules/potential-candidate/dto/potential-candidate-summary.dto.ts#L3).

| Field | Type | Validator / transformation |
|---|---|---|
| `lead` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `studying` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `reserved` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `stopped` | `number` | `Không có validator cục bộ; xem base/inferred usage` |

## PotentialCandidateResponseDto

[PotentialCandidateResponseDto](../../src/modules/potential-candidate/dto/potential-candidate.dto.ts#L6) — extends `extends StudentResponseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `guardians` | `StudentGuardianResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## PotentialCandidateListResponseDto

[PotentialCandidateListResponseDto](../../src/modules/potential-candidate/dto/potential-candidate.dto.ts#L11) — extends `extends PaginationResponseDto<PotentialCandidateResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `PotentialCandidateResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## PotentialCandidateOptionDto

[PotentialCandidateOptionDto](../../src/modules/potential-candidate/dto/potential-candidate.dto.ts#L16).

| Field | Type | Validator / transformation |
|---|---|---|
| `id` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `name` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `parentPhone?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `customerId?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## UpdatePotentialCandidateDto

[UpdatePotentialCandidateDto](../../src/modules/potential-candidate/dto/update-potential-candidate.dto.ts#L4) — extends `extends PartialType( CreatePotentialCandidateDto, )`.

| Field | Type | Validator / transformation |
|---|---|---|

## CreatePromotionDto

[CreatePromotionDto](../../src/modules/promotion/dto/create-promotion.dto.ts#L5).

| Field | Type | Validator / transformation |
|---|---|---|
| `code` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `name` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `discountType` | `string` | `@Validator.IsIn(['fixed', 'percentage']) @Validator.IsString() @Validator.IsNotEmpty()` |
| `discountValue` | `number` | `@Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0) @Validator.IsNotEmpty()` |
| `validFrom` | `string` | `@Validator.IsDateString() @Validator.IsNotEmpty()` |
| `validTo` | `string` | `@Validator.IsDateString() @Validator.IsNotEmpty()` |
| `status` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |

## UpdatePromotionDto

[UpdatePromotionDto](../../src/modules/promotion/dto/create-promotion.dto.ts#L49) — extends `extends PartialType(CreatePromotionDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetPromotionDto

[GetPromotionDto](../../src/modules/promotion/dto/get-promotion.dto.ts#L6) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `code?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `name?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `discountType?` | `string` | `@Validator.IsOptional() @Validator.IsIn(['fixed', 'percentage']) @Validator.IsString()` |
| `discountValue?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0)` |
| `validFrom?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `validTo?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `status?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |

## PromotionResponseDto

[PromotionResponseDto](../../src/modules/promotion/dto/promotion.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `code` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `name` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `discountType` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `discountValue` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `validFrom` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `validTo` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## PromotionListResponseDto

[PromotionListResponseDto](../../src/modules/promotion/dto/promotion.dto.ts#L32) — extends `extends PaginationResponseDto<PromotionResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `PromotionResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateQrPaymentDto

[CreateQrPaymentDto](../../src/modules/qr-payment/dto/create-qr-payment.dto.ts#L6).

| Field | Type | Validator / transformation |
|---|---|---|
| `transactionId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `amount` | `number` | `@Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0) @Validator.IsNotEmpty()` |
| `qrContent` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `status` | `QrPaymentStatus` | `@Validator.IsEnum(QrPaymentStatus) @Validator.IsNotEmpty()` |
| `expiresAt` | `string` | `@Validator.IsDateString() @Validator.IsNotEmpty()` |
| `externalReference?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |

## UpdateQrPaymentDto

[UpdateQrPaymentDto](../../src/modules/qr-payment/dto/create-qr-payment.dto.ts#L44) — extends `extends PartialType(CreateQrPaymentDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetQrPaymentDto

[GetQrPaymentDto](../../src/modules/qr-payment/dto/get-qr-payment.dto.ts#L7) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `transactionId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `amount?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0)` |
| `status?` | `QrPaymentStatus` | `@Validator.IsOptional() @Validator.IsEnum(QrPaymentStatus)` |
| `expiresAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `externalReference?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |

## QrPaymentResponseDto

[QrPaymentResponseDto](../../src/modules/qr-payment/dto/qr-payment.dto.ts#L6) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `transactionId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `amount` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `qrContent` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `QrPaymentStatus` | `Không có validator cục bộ; xem base/inferred usage` |
| `expiresAt` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `externalReference?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |

## QrPaymentListResponseDto

[QrPaymentListResponseDto](../../src/modules/qr-payment/dto/qr-payment.dto.ts#L30) — extends `extends PaginationResponseDto<QrPaymentResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `QrPaymentResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateReceiptDto

[CreateReceiptDto](../../src/modules/receipt/dto/create-receipt.dto.ts#L5).

| Field | Type | Validator / transformation |
|---|---|---|
| `code` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `paymentId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `transactionId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `status` | `ReceiptStatus` | `@Validator.IsEnum(ReceiptStatus) @Validator.IsNotEmpty()` |
| `issuedAt` | `string` | `@Validator.IsDateString() @Validator.IsNotEmpty()` |
| `issuedBy` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `cancelledAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `cancelledBy?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `cancelReason?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |

## UpdateReceiptDto

[UpdateReceiptDto](../../src/modules/receipt/dto/create-receipt.dto.ts#L56) — extends `extends PartialType(CreateReceiptDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetReceiptDto

[GetReceiptDto](../../src/modules/receipt/dto/get-receipt.dto.ts#L6) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `code?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `paymentId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `transactionId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `status?` | `ReceiptStatus` | `@Validator.IsOptional() @Validator.IsEnum(ReceiptStatus)` |
| `issuedAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `issuedBy?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `cancelledAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `cancelledBy?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |

## ReceiptResponseDto

[ReceiptResponseDto](../../src/modules/receipt/dto/receipt.dto.ts#L6) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `code` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `paymentId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `transactionId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `ReceiptStatus` | `Không có validator cục bộ; xem base/inferred usage` |
| `issuedAt` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `issuedBy` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `cancelledAt?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `cancelledBy?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `cancelReason?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |

## ReceiptListResponseDto

[ReceiptListResponseDto](../../src/modules/receipt/dto/receipt.dto.ts#L39) — extends `extends PaginationResponseDto<ReceiptResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `ReceiptResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateRefundDto

[CreateRefundDto](../../src/modules/refund/dto/create-refund.dto.ts#L5).

| Field | Type | Validator / transformation |
|---|---|---|
| `transactionId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `paymentId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `amount` | `number` | `@Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0) @Validator.IsNotEmpty()` |
| `method` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `reason` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `status` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |

## UpdateRefundDto

[UpdateRefundDto](../../src/modules/refund/dto/create-refund.dto.ts#L39) — extends `extends PartialType(CreateRefundDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetRefundDto

[GetRefundDto](../../src/modules/refund/dto/get-refund.dto.ts#L6) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `transactionId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `paymentId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `amount?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0)` |
| `method?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `status?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |

## RefundResponseDto

[RefundResponseDto](../../src/modules/refund/dto/refund.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `transactionId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `paymentId?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `amount` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `method` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `reason` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## RefundListResponseDto

[RefundListResponseDto](../../src/modules/refund/dto/refund.dto.ts#L25) — extends `extends PaginationResponseDto<RefundResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `RefundResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateRoleDto

[CreateRoleDto](../../src/modules/role/dto/create-role.dto.ts#L4).

| Field | Type | Validator / transformation |
|---|---|---|
| `code` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `name` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |

## UpdateRoleDto

[UpdateRoleDto](../../src/modules/role/dto/create-role.dto.ts#L16) — extends `extends PartialType(CreateRoleDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetRoleDto

[GetRoleDto](../../src/modules/role/dto/get-role.dto.ts#L5) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `code?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `name?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |

## RoleResponseDto

[RoleResponseDto](../../src/modules/role/dto/role.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `code` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `name` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## RoleListResponseDto

[RoleListResponseDto](../../src/modules/role/dto/role.dto.ts#L13) — extends `extends PaginationResponseDto<RoleResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `RoleResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateRolePermissionDto

[CreateRolePermissionDto](../../src/modules/role-permission/dto/create-role-permission.dto.ts#L4).

| Field | Type | Validator / transformation |
|---|---|---|
| `roleId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `permissionId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |

## UpdateRolePermissionDto

[UpdateRolePermissionDto](../../src/modules/role-permission/dto/create-role-permission.dto.ts#L16) — extends `extends PartialType( CreateRolePermissionDto, )`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetRolePermissionDto

[GetRolePermissionDto](../../src/modules/role-permission/dto/get-role-permission.dto.ts#L5) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `roleId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `permissionId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |

## RolePermissionResponseDto

[RolePermissionResponseDto](../../src/modules/role-permission/dto/role-permission.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `roleId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `permissionId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## RolePermissionListResponseDto

[RolePermissionListResponseDto](../../src/modules/role-permission/dto/role-permission.dto.ts#L13) — extends `extends PaginationResponseDto<RolePermissionResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `RolePermissionResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateRoomDto

[CreateRoomDto](../../src/modules/room/dto/create-room.dto.ts#L5).

| Field | Type | Validator / transformation |
|---|---|---|
| `branchId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `code` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `name` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `capacity` | `number` | `@Transformer.Type(() => Number) @Validator.IsInt() @Validator.Min(0) @Validator.IsNotEmpty()` |
| `equipment?` | `Record<string, unknown>` | `@Validator.IsOptional() @Validator.IsObject()` |
| `status` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |

## UpdateRoomDto

[UpdateRoomDto](../../src/modules/room/dto/create-room.dto.ts#L39) — extends `extends PartialType(CreateRoomDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetRoomDto

[GetRoomDto](../../src/modules/room/dto/get-room.dto.ts#L6) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `branchId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `code?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `name?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `capacity?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsInt() @Validator.Min(0)` |
| `status?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |

## RoomResponseDto

[RoomResponseDto](../../src/modules/room/dto/room.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `branchId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `code` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `name` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `capacity` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `equipment?` | `Record<string, unknown> \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## RoomListResponseDto

[RoomListResponseDto](../../src/modules/room/dto/room.dto.ts#L25) — extends `extends PaginationResponseDto<RoomResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `RoomResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateScheduleDto

[CreateScheduleDto](../../src/modules/schedule/dto/create-schedule.dto.ts#L5).

| Field | Type | Validator / transformation |
|---|---|---|
| `classId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `teacherId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `roomId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `branchId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `startAt` | `string` | `@Validator.IsDateString() @Validator.IsNotEmpty()` |
| `endAt` | `string` | `@Validator.IsDateString() @Validator.IsNotEmpty()` |
| `status` | `ScheduleStatus` | `@Validator.IsEnum(ScheduleStatus) @Validator.IsNotEmpty()` |
| `lessonNote?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `teacherNote?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `parentScheduleId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `cancelledAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |

## UpdateScheduleDto

[UpdateScheduleDto](../../src/modules/schedule/dto/create-schedule.dto.ts#L66) — extends `extends PartialType(CreateScheduleDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetScheduleDto

[GetScheduleDto](../../src/modules/schedule/dto/get-schedule.dto.ts#L6) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `classId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `teacherId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `roomId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `branchId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `startAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `endAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `status?` | `ScheduleStatus` | `@Validator.IsOptional() @Validator.IsEnum(ScheduleStatus)` |
| `parentScheduleId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `cancelledAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |

## ScheduleSummaryQueryDto

[ScheduleSummaryQueryDto](../../src/modules/schedule/dto/schedule-summary-query.dto.ts#L5).

| Field | Type | Validator / transformation |
|---|---|---|
| `startAt` | `string` | `@Validator.IsDateString()` |
| `endAt` | `string` | `@Validator.IsDateString()` |
| `branchId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `courseId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `classId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `teacherId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `roomId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `status?` | `ScheduleStatus` | `@Validator.IsOptional() @Validator.IsEnum(ScheduleStatus)` |

## ScheduleSummaryStatisticsDto

[ScheduleSummaryStatisticsDto](../../src/modules/schedule/dto/schedule-summary.dto.ts#L4).

| Field | Type | Validator / transformation |
|---|---|---|
| `todayClasses` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `checkedClasses` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `upcomingClasses` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `conflictClasses` | `number` | `Không có validator cục bộ; xem base/inferred usage` |

## CalendarScheduleDto

[CalendarScheduleDto](../../src/modules/schedule/dto/schedule-summary.dto.ts#L11).

| Field | Type | Validator / transformation |
|---|---|---|
| `id` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `classId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `classCode` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `className` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `courseId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `course` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `teacherId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `teacher` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `roomId` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `room` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `branchId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `branch` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `start` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `end` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `ScheduleStatus` | `Không có validator cục bộ; xem base/inferred usage` |
| `lessonNote` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `teacherNote` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `parentScheduleId` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `cancelledAt` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `teacherConfirmedAt` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `teacherConfirmedBy` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `livekitRoomCreatedAt` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |

## IdNameOptionDto

[IdNameOptionDto](../../src/modules/schedule/dto/schedule-summary.dto.ts#L40).

| Field | Type | Validator / transformation |
|---|---|---|
| `id` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `name` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## ClassOptionDto

[ClassOptionDto](../../src/modules/schedule/dto/schedule-summary.dto.ts#L45) — extends `extends IdNameOptionDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `code` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `courseId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## RoomOptionDto

[RoomOptionDto](../../src/modules/schedule/dto/schedule-summary.dto.ts#L50) — extends `extends IdNameOptionDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `branchId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## ScheduleFilterOptionsDto

[ScheduleFilterOptionsDto](../../src/modules/schedule/dto/schedule-summary.dto.ts#L54).

| Field | Type | Validator / transformation |
|---|---|---|
| `branches` | `IdNameOptionDto[]` | `Không có validator cục bộ; xem base/inferred usage` |
| `courses` | `IdNameOptionDto[]` | `Không có validator cục bộ; xem base/inferred usage` |
| `classes` | `ClassOptionDto[]` | `Không có validator cục bộ; xem base/inferred usage` |
| `teachers` | `IdNameOptionDto[]` | `Không có validator cục bộ; xem base/inferred usage` |
| `rooms` | `RoomOptionDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## ScheduleSummaryResponseDto

[ScheduleSummaryResponseDto](../../src/modules/schedule/dto/schedule-summary.dto.ts#L62).

| Field | Type | Validator / transformation |
|---|---|---|
| `statistics` | `ScheduleSummaryStatisticsDto` | `Không có validator cục bộ; xem base/inferred usage` |
| `schedules` | `CalendarScheduleDto[]` | `Không có validator cục bộ; xem base/inferred usage` |
| `filterOptions` | `ScheduleFilterOptionsDto` | `Không có validator cục bộ; xem base/inferred usage` |
| `teacherLeaves` | `unknown[]` | `Không có validator cục bộ; xem base/inferred usage` |

## ScheduleResponseDto

[ScheduleResponseDto](../../src/modules/schedule/dto/schedule.dto.ts#L6) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `classId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `teacherId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `roomId?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `branchId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `startAt` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `endAt` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `ScheduleStatus` | `Không có validator cục bộ; xem base/inferred usage` |
| `lessonNote?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `teacherNote?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `parentScheduleId?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `cancelledAt?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `teacherConfirmedAt?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `teacherConfirmedBy?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `livekitRoomCreatedAt?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |

## ScheduleListResponseDto

[ScheduleListResponseDto](../../src/modules/schedule/dto/schedule.dto.ts#L54) — extends `extends PaginationResponseDto<ScheduleResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `ScheduleResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateScholarshipDto

[CreateScholarshipDto](../../src/modules/scholarship/dto/create-scholarship.dto.ts#L5).

| Field | Type | Validator / transformation |
|---|---|---|
| `code` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `name` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `discountType` | `string` | `@Validator.IsIn(['fixed', 'percentage']) @Validator.IsString() @Validator.IsNotEmpty()` |
| `discountValue` | `number` | `@Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0) @Validator.IsNotEmpty()` |
| `validFrom` | `string` | `@Validator.IsDateString() @Validator.IsNotEmpty()` |
| `validTo` | `string` | `@Validator.IsDateString() @Validator.IsNotEmpty()` |
| `status` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |

## UpdateScholarshipDto

[UpdateScholarshipDto](../../src/modules/scholarship/dto/create-scholarship.dto.ts#L49) — extends `extends PartialType(CreateScholarshipDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetScholarshipDto

[GetScholarshipDto](../../src/modules/scholarship/dto/get-scholarship.dto.ts#L6) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `code?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `name?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `discountType?` | `string` | `@Validator.IsOptional() @Validator.IsIn(['fixed', 'percentage']) @Validator.IsString()` |
| `discountValue?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0)` |
| `validFrom?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `validTo?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `status?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |

## ScholarshipResponseDto

[ScholarshipResponseDto](../../src/modules/scholarship/dto/scholarship.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `code` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `name` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `discountType` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `discountValue` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `validFrom` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `validTo` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## ScholarshipListResponseDto

[ScholarshipListResponseDto](../../src/modules/scholarship/dto/scholarship.dto.ts#L32) — extends `extends PaginationResponseDto<ScholarshipResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `ScholarshipResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateScoreDto

[CreateScoreDto](../../src/modules/score/dto/create-score.dto.ts#L5).

| Field | Type | Validator / transformation |
|---|---|---|
| `studentId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `classId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `scheduleId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `teacherId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `title` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `subject` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `scoreDate` | `string` | `@Validator.IsDateString() @Validator.IsNotEmpty()` |
| `score` | `number` | `@Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0) @Validator.IsNotEmpty()` |
| `maxScore` | `number` | `@Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0) @Validator.IsNotEmpty()` |
| `rank?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsInt() @Validator.Min(0)` |
| `note?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |

## UpdateScoreDto

[UpdateScoreDto](../../src/modules/score/dto/create-score.dto.ts#L68) — extends `extends PartialType(CreateScoreDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetScoreDto

[GetScoreDto](../../src/modules/score/dto/get-score.dto.ts#L6) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `studentId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `classId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `scheduleId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `teacherId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `title?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `subject?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `scoreDate?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `score?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0)` |
| `maxScore?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0)` |
| `rank?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsInt() @Validator.Min(0)` |

## ScoreResponseDto

[ScoreResponseDto](../../src/modules/score/dto/score.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `studentId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `classId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `scheduleId?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `teacherId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `title` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `subject` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `scoreDate` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `score` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `maxScore` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `rank?` | `number \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `note?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |

## ScoreListResponseDto

[ScoreListResponseDto](../../src/modules/score/dto/score.dto.ts#L40) — extends `extends PaginationResponseDto<ScoreResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `ScoreResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateSpecialtyDto

[CreateSpecialtyDto](../../src/modules/specialty/dto/create-specialty.dto.ts#L4).

| Field | Type | Validator / transformation |
|---|---|---|
| `code` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `name` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `status` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |

## UpdateSpecialtyDto

[UpdateSpecialtyDto](../../src/modules/specialty/dto/create-specialty.dto.ts#L21) — extends `extends PartialType(CreateSpecialtyDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetSpecialtyDto

[GetSpecialtyDto](../../src/modules/specialty/dto/get-specialty.dto.ts#L5) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `code?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `name?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `status?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |

## SpecialtyResponseDto

[SpecialtyResponseDto](../../src/modules/specialty/dto/specialty.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `code` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `name` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## SpecialtyListResponseDto

[SpecialtyListResponseDto](../../src/modules/specialty/dto/specialty.dto.ts#L16) — extends `extends PaginationResponseDto<SpecialtyResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `SpecialtyResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateStaffDto

[CreateStaffDto](../../src/modules/staff/dto/create-staff.dto.ts#L5).

| Field | Type | Validator / transformation |
|---|---|---|
| `code` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `branchId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `departmentId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `positionId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `specialtyId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `name` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `type` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `phone?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `email?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `status` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `startDate?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `birthDate?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `gender?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `citizenId?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `address?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `major?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `degree?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `experienceYears?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsInt() @Validator.Min(0)` |
| `languages?` | `Record<string, unknown>` | `@Validator.IsOptional() @Validator.IsObject()` |
| `skills?` | `Record<string, unknown>` | `@Validator.IsOptional() @Validator.IsObject()` |
| `deletedAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |

## UpdateStaffDto

[UpdateStaffDto](../../src/modules/staff/dto/create-staff.dto.ts#L118) — extends `extends PartialType(CreateStaffDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetStaffDto

[GetStaffDto](../../src/modules/staff/dto/get-staff.dto.ts#L6) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `code?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `branchId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `departmentId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `positionId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `specialtyId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `name?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `type?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `phone?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `email?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `status?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `startDate?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `birthDate?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `gender?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `citizenId?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `major?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `degree?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `experienceYears?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsInt() @Validator.Min(0)` |
| `deletedAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |

## StaffSummaryStatisticsDto

[StaffSummaryStatisticsDto](../../src/modules/staff/dto/staff-summary.dto.ts#L3).

| Field | Type | Validator / transformation |
|---|---|---|
| `totalStaff` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `teachers` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `employees` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `activeStaff` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `inactiveStaff` | `number` | `Không có validator cục bộ; xem base/inferred usage` |

## DepartmentChartPointDto

[DepartmentChartPointDto](../../src/modules/staff/dto/staff-summary.dto.ts#L11).

| Field | Type | Validator / transformation |
|---|---|---|
| `departmentId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `name` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `value` | `number` | `Không có validator cục bộ; xem base/inferred usage` |

## SpecialtyChartPointDto

[SpecialtyChartPointDto](../../src/modules/staff/dto/staff-summary.dto.ts#L17).

| Field | Type | Validator / transformation |
|---|---|---|
| `specialtyId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `name` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `value` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `fill` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## MonthlyKpiPointDto

[MonthlyKpiPointDto](../../src/modules/staff/dto/staff-summary.dto.ts#L24).

| Field | Type | Validator / transformation |
|---|---|---|
| `month` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `score` | `number` | `Không có validator cục bộ; xem base/inferred usage` |

## KpiCompletionPointDto

[KpiCompletionPointDto](../../src/modules/staff/dto/staff-summary.dto.ts#L29).

| Field | Type | Validator / transformation |
|---|---|---|
| `name` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `value` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `fill` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## StaffSummaryChartsDto

[StaffSummaryChartsDto](../../src/modules/staff/dto/staff-summary.dto.ts#L35).

| Field | Type | Validator / transformation |
|---|---|---|
| `departments` | `DepartmentChartPointDto[]` | `Không có validator cục bộ; xem base/inferred usage` |
| `specialties` | `SpecialtyChartPointDto[]` | `Không có validator cục bộ; xem base/inferred usage` |
| `monthlyKpi` | `MonthlyKpiPointDto[]` | `Không có validator cục bộ; xem base/inferred usage` |
| `kpiCompletion` | `KpiCompletionPointDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## StaffNeedAttentionDto

[StaffNeedAttentionDto](../../src/modules/staff/dto/staff-summary.dto.ts#L49).

| Field | Type | Validator / transformation |
|---|---|---|
| `id` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `code` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `name` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `position` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `department` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## StaffSummaryResponseDto

[StaffSummaryResponseDto](../../src/modules/staff/dto/staff-summary.dto.ts#L58).

| Field | Type | Validator / transformation |
|---|---|---|
| `statistics` | `StaffSummaryStatisticsDto` | `Không có validator cục bộ; xem base/inferred usage` |
| `charts` | `StaffSummaryChartsDto` | `Không có validator cục bộ; xem base/inferred usage` |
| `staffsNeedAttention` | `StaffNeedAttentionDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## StaffResponseDto

[StaffResponseDto](../../src/modules/staff/dto/staff.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `code` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `branchId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `departmentId?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `positionId?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `specialtyId?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `name` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `type` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `phone?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `email?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `startDate?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `birthDate?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `gender?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `citizenId?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `address?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `major?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `degree?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `experienceYears?` | `number \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `languages?` | `Record<string, unknown> \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `skills?` | `Record<string, unknown> \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `deletedAt?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |

## StaffListResponseDto

[StaffListResponseDto](../../src/modules/staff/dto/staff.dto.ts#L70) — extends `extends PaginationResponseDto<StaffResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `StaffResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateStaffCertificateDto

[CreateStaffCertificateDto](../../src/modules/staff-certificate/dto/create-staff-certificate.dto.ts#L5).

| Field | Type | Validator / transformation |
|---|---|---|
| `staffId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `title` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `issuer?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `issuedAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `expiresAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `noExpiration?` | `boolean` | `@Validator.IsOptional() @Transformer.Transform(({ value }: { value: unknown }): unknown => value === 'true' ? true : value === 'false' ? false : value, ) @Validator.IsBoolean()` |
| `fileId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `note?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |

## UpdateStaffCertificateDto

[UpdateStaffCertificateDto](../../src/modules/staff-certificate/dto/create-staff-certificate.dto.ts#L50) — extends `extends PartialType( CreateStaffCertificateDto, )`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetStaffCertificateDto

[GetStaffCertificateDto](../../src/modules/staff-certificate/dto/get-staff-certificate.dto.ts#L6) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `staffId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `title?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `issuer?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `issuedAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `expiresAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `noExpiration?` | `boolean` | `@Validator.IsOptional() @Transformer.Transform(({ value }: { value: unknown }): unknown => value === 'true' ? true : value === 'false' ? false : value, ) @Validator.IsBoolean()` |
| `fileId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |

## StaffCertificateResponseDto

[StaffCertificateResponseDto](../../src/modules/staff-certificate/dto/staff-certificate.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `staffId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `title` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `issuer?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `issuedAt?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `expiresAt?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `noExpiration` | `boolean` | `Không có validator cục bộ; xem base/inferred usage` |
| `fileId?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `note?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |

## StaffCertificateListResponseDto

[StaffCertificateListResponseDto](../../src/modules/staff-certificate/dto/staff-certificate.dto.ts#L31) — extends `extends PaginationResponseDto<StaffCertificateResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `StaffCertificateResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## AssignStudentSaleDto

[AssignStudentSaleDto](../../src/modules/student/dto/assign-student-sale.dto.ts#L4).

| Field | Type | Validator / transformation |
|---|---|---|
| `saleUserId` | `string \| null` | `@ValidateIf((_object: unknown, value: unknown) => value !== null) @IsDefined() @IsUUID()` |

## StudentSaleOptionsQueryDto

[StudentSaleOptionsQueryDto](../../src/modules/student/dto/assign-student-sale.dto.ts#L15).

| Field | Type | Validator / transformation |
|---|---|---|
| `branchId` | `string` | `@IsUUID()` |

## CreateStudentAccountDto

[CreateStudentAccountDto](../../src/modules/student/dto/create-student-account.dto.ts#L5).

| Field | Type | Validator / transformation |
|---|---|---|
| `email` | `string` | `@Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim().toLowerCase() : value, ) @IsEmail() @IsNotEmpty()` |

## StudentAccountResponseDto

[StudentAccountResponseDto](../../src/modules/student/dto/create-student-account.dto.ts#L17).

| Field | Type | Validator / transformation |
|---|---|---|
| `studentId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `accountId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `email` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `userType` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateStudentDto

[CreateStudentDto](../../src/modules/student/dto/create-student.dto.ts#L6).

| Field | Type | Validator / transformation |
|---|---|---|
| `assignedSaleUserId?` | `string \| null` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `code` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `branchId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `name` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `gender?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `birthDate?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `birthDateEstimated?` | `boolean` | `@Validator.IsOptional() @Validator.IsBoolean()` |
| `phone?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `email` | `string` | `@Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim().toLowerCase() : value, ) @Validator.IsEmail() @Validator.IsNotEmpty()` |
| `avatarUrl?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `school?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `className?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `address?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `status` | `StudentStatus` | `@Validator.IsEnum(StudentStatus) @Validator.IsNotEmpty()` |
| `enrollmentDate?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `note?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `deletedAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |

## UpdateStudentDto

[UpdateStudentDto](../../src/modules/student/dto/create-student.dto.ts#L111) — extends `extends PartialType(CreateStudentDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetStudentDto

[GetStudentDto](../../src/modules/student/dto/get-student.dto.ts#L6) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `code?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `branchId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `name?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `gender?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `birthDate?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `phone?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `email?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `status?` | `StudentStatus` | `@Validator.IsOptional() @Validator.IsEnum(StudentStatus)` |
| `enrollmentDate?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `deletedAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |

## StudentProfileQueryDto

[StudentProfileQueryDto](../../src/modules/student/dto/student-operations.dto.ts#L16).

| Field | Type | Validator / transformation |
|---|---|---|
| `section` | `inferred` | `@IsIn([ 'overview', 'attendance', 'scores', 'homework', 'tuition', 'history', 'certificates', ])` |
| `page` | `inferred` | `@Type(() => Number) @IsInt() @Min(1)` |
| `size` | `inferred` | `@Type(() => Number) @IsInt() @Min(1) @Max(100)` |

## StudentStatusActionDto

[StudentStatusActionDto](../../src/modules/student/dto/student-operations.dto.ts#L54).

| Field | Type | Validator / transformation |
|---|---|---|
| `effectiveDate` | `string` | `@IsDateString({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}$/)` |
| `reason` | `string` | `@Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value, ) @IsString() @IsNotEmpty() @MaxLength(2000)` |

## TransferStudentClassDto

[TransferStudentClassDto](../../src/modules/student/dto/student-operations.dto.ts#L73) — extends `extends StudentStatusActionDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `enrollmentId` | `string` | `@IsUUID()` |
| `targetClassId` | `string` | `@IsUUID()` |

## ExtendStudentEnrollmentDto

[ExtendStudentEnrollmentDto](../../src/modules/student/dto/student-operations.dto.ts#L85).

| Field | Type | Validator / transformation |
|---|---|---|
| `enrollmentId` | `string` | `@IsUUID()` |
| `expiresAt` | `string` | `@IsDateString({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}$/)` |
| `reason` | `string` | `@Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value, ) @IsString() @IsNotEmpty() @MaxLength(2000)` |

## StudentStatisticsDto

[StudentStatisticsDto](../../src/modules/student/dto/student-summary.dto.ts#L4).

| Field | Type | Validator / transformation |
|---|---|---|
| `totalStudents` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `trialStudents` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `activeStudents` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `potentialStudents` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `reservedStudents` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `stoppedStudents` | `number` | `Không có validator cục bộ; xem base/inferred usage` |

## StatusDistributionDto

[StatusDistributionDto](../../src/modules/student/dto/student-summary.dto.ts#L13).

| Field | Type | Validator / transformation |
|---|---|---|
| `status` | `StudentStatus` | `Không có validator cục bộ; xem base/inferred usage` |
| `label` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `value` | `number` | `Không có validator cục bộ; xem base/inferred usage` |

## MonthlyEnrollmentDto

[MonthlyEnrollmentDto](../../src/modules/student/dto/student-summary.dto.ts#L19).

| Field | Type | Validator / transformation |
|---|---|---|
| `label` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `value` | `number` | `Không có validator cục bộ; xem base/inferred usage` |

## CourseDistributionDto

[CourseDistributionDto](../../src/modules/student/dto/student-summary.dto.ts#L24).

| Field | Type | Validator / transformation |
|---|---|---|
| `courseId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `name` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `value` | `number` | `Không có validator cục bộ; xem base/inferred usage` |

## BranchDistributionDto

[BranchDistributionDto](../../src/modules/student/dto/student-summary.dto.ts#L30).

| Field | Type | Validator / transformation |
|---|---|---|
| `branchId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `name` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `value` | `number` | `Không có validator cục bộ; xem base/inferred usage` |

## StudentChartsDto

[StudentChartsDto](../../src/modules/student/dto/student-summary.dto.ts#L36).

| Field | Type | Validator / transformation |
|---|---|---|
| `statusDistribution` | `StatusDistributionDto[]` | `Không có validator cục bộ; xem base/inferred usage` |
| `monthlyEnrollment` | `MonthlyEnrollmentDto[]` | `Không có validator cục bộ; xem base/inferred usage` |
| `courseDistribution` | `CourseDistributionDto[]` | `Không có validator cục bộ; xem base/inferred usage` |
| `branchDistribution` | `BranchDistributionDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## StudentSummaryResponseDto

[StudentSummaryResponseDto](../../src/modules/student/dto/student-summary.dto.ts#L50).

| Field | Type | Validator / transformation |
|---|---|---|
| `statistics` | `StudentStatisticsDto` | `Không có validator cục bộ; xem base/inferred usage` |
| `charts` | `StudentChartsDto` | `Không có validator cục bộ; xem base/inferred usage` |

## StudentResponseDto

[StudentResponseDto](../../src/modules/student/dto/student.dto.ts#L6) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `hasAccount?` | `boolean` | `Không có validator cục bộ; xem base/inferred usage` |
| `accountId?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `loginEmail?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `assignedSaleUserId?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `code` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `branchId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `name` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `gender?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `birthDate?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `birthDateEstimated` | `boolean` | `Không có validator cục bộ; xem base/inferred usage` |
| `phone?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `email?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `avatarUrl?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `school?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `className?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `address?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `StudentStatus` | `Không có validator cục bộ; xem base/inferred usage` |
| `enrollmentDate?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `note?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `deletedAt?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |

## StudentListResponseDto

[StudentListResponseDto](../../src/modules/student/dto/student.dto.ts#L75) — extends `extends PaginationResponseDto<StudentResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `StudentResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateStudentCertificateDto

[CreateStudentCertificateDto](../../src/modules/student-certificate/dto/create-student-certificate.dto.ts#L5).

| Field | Type | Validator / transformation |
|---|---|---|
| `studentId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `courseId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `title` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `issuedAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `expectedAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `status` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `issuer?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `score?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0)` |
| `fileId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `note?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |

## UpdateStudentCertificateDto

[UpdateStudentCertificateDto](../../src/modules/student-certificate/dto/create-student-certificate.dto.ts#L59) — extends `extends PartialType( CreateStudentCertificateDto, )`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetStudentCertificateDto

[GetStudentCertificateDto](../../src/modules/student-certificate/dto/get-student-certificate.dto.ts#L6) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `studentId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `courseId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `title?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `issuedAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `expectedAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `status?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `issuer?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `score?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0)` |
| `fileId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |

## StudentCertificateResponseDto

[StudentCertificateResponseDto](../../src/modules/student-certificate/dto/student-certificate.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `studentId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `courseId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `title` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `issuedAt?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `expectedAt?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `issuer?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `score?` | `number \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `fileId?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `note?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |

## StudentCertificateListResponseDto

[StudentCertificateListResponseDto](../../src/modules/student-certificate/dto/student-certificate.dto.ts#L37) — extends `extends PaginationResponseDto<StudentCertificateResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `StudentCertificateResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateStudentGuardianDto

[CreateStudentGuardianDto](../../src/modules/student-guardian/dto/create-student-guardian.dto.ts#L5).

| Field | Type | Validator / transformation |
|---|---|---|
| `studentId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `name` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `phone` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `relationship` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `isPrimary?` | `boolean` | `@Validator.IsOptional() @Transformer.Transform(({ value }: { value: unknown }): unknown => value === 'true' ? true : value === 'false' ? false : value, ) @Validator.IsBoolean()` |

## UpdateStudentGuardianDto

[UpdateStudentGuardianDto](../../src/modules/student-guardian/dto/create-student-guardian.dto.ts#L35) — extends `extends PartialType( CreateStudentGuardianDto, )`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetStudentGuardianDto

[GetStudentGuardianDto](../../src/modules/student-guardian/dto/get-student-guardian.dto.ts#L6) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `studentId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `name?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `phone?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `relationship?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `isPrimary?` | `boolean` | `@Validator.IsOptional() @Transformer.Transform(({ value }: { value: unknown }): unknown => value === 'true' ? true : value === 'false' ? false : value, ) @Validator.IsBoolean()` |

## GuardianStatisticsDto

[GuardianStatisticsDto](../../src/modules/student-guardian/dto/student-guardian-summary.dto.ts#L3).

| Field | Type | Validator / transformation |
|---|---|---|
| `totalGuardians` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `activeGuardians` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `careNeededGuardians` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `debtGuardians` | `number` | `Không có validator cục bộ; xem base/inferred usage` |

## CommunicationPointDto

[CommunicationPointDto](../../src/modules/student-guardian/dto/student-guardian-summary.dto.ts#L10).

| Field | Type | Validator / transformation |
|---|---|---|
| `month` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `calls` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `messages` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `meetings` | `number` | `Không có validator cục bộ; xem base/inferred usage` |

## GuardianStatusPointDto

[GuardianStatusPointDto](../../src/modules/student-guardian/dto/student-guardian-summary.dto.ts#L17).

| Field | Type | Validator / transformation |
|---|---|---|
| `name` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `value` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `fill` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## PaymentByBranchDto

[PaymentByBranchDto](../../src/modules/student-guardian/dto/student-guardian-summary.dto.ts#L23).

| Field | Type | Validator / transformation |
|---|---|---|
| `branch` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `paid` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `debt` | `number` | `Không có validator cục bộ; xem base/inferred usage` |

## GuardianChartsDto

[GuardianChartsDto](../../src/modules/student-guardian/dto/student-guardian-summary.dto.ts#L29).

| Field | Type | Validator / transformation |
|---|---|---|
| `communication` | `CommunicationPointDto[]` | `Không có validator cục bộ; xem base/inferred usage` |
| `statusDistribution` | `GuardianStatusPointDto[]` | `Không có validator cục bộ; xem base/inferred usage` |
| `paymentByBranch` | `PaymentByBranchDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## RecentCareActivityDto

[RecentCareActivityDto](../../src/modules/student-guardian/dto/student-guardian-summary.dto.ts#L40).

| Field | Type | Validator / transformation |
|---|---|---|
| `id` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `type` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `title` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `parent` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `time` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## StudentGuardianSummaryResponseDto

[StudentGuardianSummaryResponseDto](../../src/modules/student-guardian/dto/student-guardian-summary.dto.ts#L49).

| Field | Type | Validator / transformation |
|---|---|---|
| `statistics` | `GuardianStatisticsDto` | `Không có validator cục bộ; xem base/inferred usage` |
| `charts` | `GuardianChartsDto` | `Không có validator cục bộ; xem base/inferred usage` |
| `recentCareActivities` | `RecentCareActivityDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## StudentGuardianResponseDto

[StudentGuardianResponseDto](../../src/modules/student-guardian/dto/student-guardian.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `studentId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `name` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `phone` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `relationship` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `isPrimary` | `boolean` | `Không có validator cục bộ; xem base/inferred usage` |

## StudentGuardianListResponseDto

[StudentGuardianListResponseDto](../../src/modules/student-guardian/dto/student-guardian.dto.ts#L22) — extends `extends PaginationResponseDto<StudentGuardianResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `StudentGuardianResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## ImportSkippedDto

[ImportSkippedDto](../../src/modules/student-import/dto/import-student.dto.ts#L10).

| Field | Type | Validator / transformation |
|---|---|---|
| `rowNumber` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `sheetName` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `reason` | `ImportSkipReason` | `Không có validator cục bộ; xem base/inferred usage` |
| `studentCode` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `studentName?` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `existingStudent?` | `{ id: string; code: string; name: string }` | `Không có validator cục bộ; xem base/inferred usage` |
| `classCode?` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `courseLevel?` | `number \| string` | `Không có validator cục bộ; xem base/inferred usage` |
| `message?` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## ImportCreatedDto

[ImportCreatedDto](../../src/modules/student-import/dto/import-student.dto.ts#L57).

| Field | Type | Validator / transformation |
|---|---|---|
| `rowNumber` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `sheetName` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `studentId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `studentCode` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `studentName` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `enrollmentId?` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `financeTransactionId?` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `paymentId?` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## ImportStudentResponseDto

[ImportStudentResponseDto](../../src/modules/student-import/dto/import-student.dto.ts#L83).

| Field | Type | Validator / transformation |
|---|---|---|
| `summary` | `{ totalRows: number; created: number; skipped: number; }` | `Không có validator cục bộ; xem base/inferred usage` |
| `created` | `ImportCreatedDto[]` | `Không có validator cục bộ; xem base/inferred usage` |
| `skipped` | `ImportSkippedDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateStudentStatusHistoryDto

[CreateStudentStatusHistoryDto](../../src/modules/student-status-history/dto/create-student-status-history.dto.ts#L5).

| Field | Type | Validator / transformation |
|---|---|---|
| `studentId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `fromStatus?` | `StudentStatus` | `@Validator.IsOptional() @Validator.IsEnum(StudentStatus)` |
| `toStatus` | `StudentStatus` | `@Validator.IsEnum(StudentStatus) @Validator.IsNotEmpty()` |
| `fromDate?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `toDate?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `reason?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `actorId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |

## UpdateStudentStatusHistoryDto

[UpdateStudentStatusHistoryDto](../../src/modules/student-status-history/dto/create-student-status-history.dto.ts#L50) — extends `extends PartialType( CreateStudentStatusHistoryDto, )`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetStudentStatusHistoryDto

[GetStudentStatusHistoryDto](../../src/modules/student-status-history/dto/get-student-status-history.dto.ts#L5) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `studentId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `fromStatus?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `toStatus?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `fromDate?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `toDate?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `actorId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |

## StudentStatusHistoryResponseDto

[StudentStatusHistoryResponseDto](../../src/modules/student-status-history/dto/student-status-history.dto.ts#L6) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `studentId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `fromStatus?` | `StudentStatus \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `toStatus` | `StudentStatus` | `Không có validator cục bộ; xem base/inferred usage` |
| `fromDate?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `toDate?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `reason?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `actorId?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |

## StudentStatusHistoryListResponseDto

[StudentStatusHistoryListResponseDto](../../src/modules/student-status-history/dto/student-status-history.dto.ts#L37) — extends `extends PaginationResponseDto<StudentStatusHistoryResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `StudentStatusHistoryResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## SettingsEmployeeDto

[SettingsEmployeeDto](../../src/modules/system-settings/system-settings.dto.ts#L22) — extends `extends OmitType(CreateStaffDto, [ 'deletedAt', 'email', ] as const)`.

| Field | Type | Validator / transformation |
|---|---|---|
| `email` | `string` | `@Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim().toLowerCase() : value, ) @IsEmail()` |
| `type` | `string` | `@IsIn(['ADMIN', 'TEACHER', 'KINH_DOANH'])` |
| `roleIds` | `string[]` | `@IsArray() @ArrayUnique() @IsUUID('all', { each: true })` |
| `accountStatus` | `UserStatus` | `@IsEnum(UserStatus)` |
| `password?` | `string` | `@IsOptional() @IsString() @MinLength(8) @IsByteLength(8, 72)` |

## SettingsRoleDto

[SettingsRoleDto](../../src/modules/system-settings/system-settings.dto.ts#L44).

| Field | Type | Validator / transformation |
|---|---|---|
| `code` | `string` | `@IsString() @Matches(/^[a-zA-Z0-9_-]{2,64}$/)` |
| `name` | `string` | `@IsString() @IsNotEmpty() @MaxLength(200)` |
| `permissionIds` | `string[]` | `@IsArray() @ArrayUnique() @IsUUID('all', { each: true })` |

## SettingsPermissionsDto

[SettingsPermissionsDto](../../src/modules/system-settings/system-settings.dto.ts#L52).

| Field | Type | Validator / transformation |
|---|---|---|
| `permissionIds` | `string[]` | `@IsArray() @ArrayUnique() @IsUUID('all', { each: true })` |

## SettingsRolesDto

[SettingsRolesDto](../../src/modules/system-settings/system-settings.dto.ts#L58).

| Field | Type | Validator / transformation |
|---|---|---|
| `roleIds` | `string[]` | `@IsArray() @ArrayUnique() @IsUUID('all', { each: true })` |

## SettingsLockDto

[SettingsLockDto](../../src/modules/system-settings/system-settings.dto.ts#L61).

| Field | Type | Validator / transformation |
|---|---|---|
| `locked` | `boolean` | `@IsBoolean()` |

## SettingsPasswordDto

[SettingsPasswordDto](../../src/modules/system-settings/system-settings.dto.ts#L64).

| Field | Type | Validator / transformation |
|---|---|---|
| `password` | `string` | `@IsString() @MinLength(8) @IsByteLength(8, 72)` |

## CreateTransactionPromotionDto

[CreateTransactionPromotionDto](../../src/modules/transaction-promotion/dto/create-transaction-promotion.dto.ts#L5).

| Field | Type | Validator / transformation |
|---|---|---|
| `transactionId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `promotionId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `appliedAmount` | `number` | `@Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0) @Validator.IsNotEmpty()` |

## UpdateTransactionPromotionDto

[UpdateTransactionPromotionDto](../../src/modules/transaction-promotion/dto/create-transaction-promotion.dto.ts#L24) — extends `extends PartialType( CreateTransactionPromotionDto, )`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetTransactionPromotionDto

[GetTransactionPromotionDto](../../src/modules/transaction-promotion/dto/get-transaction-promotion.dto.ts#L6) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `transactionId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `promotionId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `appliedAmount?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0)` |

## TransactionPromotionResponseDto

[TransactionPromotionResponseDto](../../src/modules/transaction-promotion/dto/transaction-promotion.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `transactionId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `promotionId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `appliedAmount` | `number` | `Không có validator cục bộ; xem base/inferred usage` |

## TransactionPromotionListResponseDto

[TransactionPromotionListResponseDto](../../src/modules/transaction-promotion/dto/transaction-promotion.dto.ts#L16) — extends `extends PaginationResponseDto<TransactionPromotionResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `TransactionPromotionResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateTransactionScholarshipDto

[CreateTransactionScholarshipDto](../../src/modules/transaction-scholarship/dto/create-transaction-scholarship.dto.ts#L5).

| Field | Type | Validator / transformation |
|---|---|---|
| `transactionId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `scholarshipId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `appliedAmount` | `number` | `@Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0) @Validator.IsNotEmpty()` |

## UpdateTransactionScholarshipDto

[UpdateTransactionScholarshipDto](../../src/modules/transaction-scholarship/dto/create-transaction-scholarship.dto.ts#L24) — extends `extends PartialType( CreateTransactionScholarshipDto, )`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetTransactionScholarshipDto

[GetTransactionScholarshipDto](../../src/modules/transaction-scholarship/dto/get-transaction-scholarship.dto.ts#L6) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `transactionId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `scholarshipId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `appliedAmount?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0)` |

## TransactionScholarshipResponseDto

[TransactionScholarshipResponseDto](../../src/modules/transaction-scholarship/dto/transaction-scholarship.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `transactionId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `scholarshipId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `appliedAmount` | `number` | `Không có validator cục bộ; xem base/inferred usage` |

## TransactionScholarshipListResponseDto

[TransactionScholarshipListResponseDto](../../src/modules/transaction-scholarship/dto/transaction-scholarship.dto.ts#L16) — extends `extends PaginationResponseDto<TransactionScholarshipResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `TransactionScholarshipResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateTransactionVoucherDto

[CreateTransactionVoucherDto](../../src/modules/transaction-voucher/dto/create-transaction-voucher.dto.ts#L5).

| Field | Type | Validator / transformation |
|---|---|---|
| `transactionId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `voucherId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `appliedAmount` | `number` | `@Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0) @Validator.IsNotEmpty()` |

## UpdateTransactionVoucherDto

[UpdateTransactionVoucherDto](../../src/modules/transaction-voucher/dto/create-transaction-voucher.dto.ts#L24) — extends `extends PartialType( CreateTransactionVoucherDto, )`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetTransactionVoucherDto

[GetTransactionVoucherDto](../../src/modules/transaction-voucher/dto/get-transaction-voucher.dto.ts#L6) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `transactionId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `voucherId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `appliedAmount?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0)` |

## TransactionVoucherResponseDto

[TransactionVoucherResponseDto](../../src/modules/transaction-voucher/dto/transaction-voucher.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `transactionId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `voucherId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `appliedAmount` | `number` | `Không có validator cục bộ; xem base/inferred usage` |

## TransactionVoucherListResponseDto

[TransactionVoucherListResponseDto](../../src/modules/transaction-voucher/dto/transaction-voucher.dto.ts#L16) — extends `extends PaginationResponseDto<TransactionVoucherResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `TransactionVoucherResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateUserAccountDto

[CreateUserAccountDto](../../src/modules/user-account/dto/create-user-account.dto.ts#L6).

| Field | Type | Validator / transformation |
|---|---|---|
| `staffId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `studentId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `email` | `string` | `@Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim().toLowerCase() : value, ) @Validator.IsEmail() @Validator.IsNotEmpty()` |
| `status` | `UserStatus` | `@Validator.IsEnum(UserStatus) @Validator.IsNotEmpty()` |
| `lastLoginAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `lockedAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `password` | `string` | `@Validator.IsString() @Validator.MinLength(8)` |

## UpdateUserAccountDto

[UpdateUserAccountDto](../../src/modules/user-account/dto/create-user-account.dto.ts#L57) — extends `extends PartialType(CreateUserAccountDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetUserAccountDto

[GetUserAccountDto](../../src/modules/user-account/dto/get-user-account.dto.ts#L6) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `staffId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `studentId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `email?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `status?` | `UserStatus` | `@Validator.IsOptional() @Validator.IsEnum(UserStatus)` |
| `lastLoginAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `lockedAt?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |

## UserAccountResponseDto

[UserAccountResponseDto](../../src/modules/user-account/dto/user-account.dto.ts#L6) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `staffId?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `studentId?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `email` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `UserStatus` | `Không có validator cục bộ; xem base/inferred usage` |
| `lastLoginAt?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |
| `lockedAt?` | `string \| null` | `Không có validator cục bộ; xem base/inferred usage` |

## UserAccountListResponseDto

[UserAccountListResponseDto](../../src/modules/user-account/dto/user-account.dto.ts#L33) — extends `extends PaginationResponseDto<UserAccountResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `UserAccountResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateUserRoleDto

[CreateUserRoleDto](../../src/modules/user-role/dto/create-user-role.dto.ts#L4).

| Field | Type | Validator / transformation |
|---|---|---|
| `userId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |
| `roleId` | `string` | `@Validator.IsUUID() @Validator.IsNotEmpty()` |

## UpdateUserRoleDto

[UpdateUserRoleDto](../../src/modules/user-role/dto/create-user-role.dto.ts#L16) — extends `extends PartialType(CreateUserRoleDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetUserRoleDto

[GetUserRoleDto](../../src/modules/user-role/dto/get-user-role.dto.ts#L5) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `userId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |
| `roleId?` | `string` | `@Validator.IsOptional() @Validator.IsUUID()` |

## UserRoleResponseDto

[UserRoleResponseDto](../../src/modules/user-role/dto/user-role.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `userId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `roleId` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## UserRoleListResponseDto

[UserRoleListResponseDto](../../src/modules/user-role/dto/user-role.dto.ts#L13) — extends `extends PaginationResponseDto<UserRoleResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `UserRoleResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## CreateVoucherDto

[CreateVoucherDto](../../src/modules/voucher/dto/create-voucher.dto.ts#L5).

| Field | Type | Validator / transformation |
|---|---|---|
| `code` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |
| `discountType` | `string` | `@Validator.IsIn(['fixed', 'percentage']) @Validator.IsString() @Validator.IsNotEmpty()` |
| `discountValue` | `number` | `@Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0) @Validator.IsNotEmpty()` |
| `validFrom` | `string` | `@Validator.IsDateString() @Validator.IsNotEmpty()` |
| `validTo` | `string` | `@Validator.IsDateString() @Validator.IsNotEmpty()` |
| `usageLimit` | `number` | `@Transformer.Type(() => Number) @Validator.IsInt() @Validator.Min(0) @Validator.IsNotEmpty()` |
| `status` | `string` | `@Validator.IsString() @Validator.IsNotEmpty()` |

## UpdateVoucherDto

[UpdateVoucherDto](../../src/modules/voucher/dto/create-voucher.dto.ts#L51) — extends `extends PartialType(CreateVoucherDto)`.

| Field | Type | Validator / transformation |
|---|---|---|

## GetVoucherDto

[GetVoucherDto](../../src/modules/voucher/dto/get-voucher.dto.ts#L6) — extends `extends PaginationRequestDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `code?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |
| `discountType?` | `string` | `@Validator.IsOptional() @Validator.IsIn(['fixed', 'percentage']) @Validator.IsString()` |
| `discountValue?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsNumber() @Validator.Min(0)` |
| `validFrom?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `validTo?` | `string` | `@Validator.IsOptional() @Validator.IsDateString()` |
| `usageLimit?` | `number` | `@Validator.IsOptional() @Transformer.Type(() => Number) @Validator.IsInt() @Validator.Min(0)` |
| `status?` | `string` | `@Validator.IsOptional() @Validator.IsString()` |

## VoucherResponseDto

[VoucherResponseDto](../../src/modules/voucher/dto/voucher.dto.ts#L5) — extends `extends BaseDto`.

| Field | Type | Validator / transformation |
|---|---|---|
| `code` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `discountType` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `discountValue` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `validFrom` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `validTo` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `usageLimit` | `number` | `Không có validator cục bộ; xem base/inferred usage` |
| `status` | `string` | `Không có validator cục bộ; xem base/inferred usage` |

## VoucherListResponseDto

[VoucherListResponseDto](../../src/modules/voucher/dto/voucher.dto.ts#L32) — extends `extends PaginationResponseDto<VoucherResponseDto>`.

| Field | Type | Validator / transformation |
|---|---|---|
| `data` | `VoucherResponseDto[]` | `Không có validator cục bộ; xem base/inferred usage` |

## WorkspaceRecordDto

[WorkspaceRecordDto](../../src/modules/workspace/workspace.dto.ts#L18).

| Field | Type | Validator / transformation |
|---|---|---|
| `kind` | `string` | `@IsIn([ 'source', 'campaign', 'care', 'teacher-leave', 'staff-kpi', 'staff-attendance', ])` |
| `name` | `string` | `@IsString() @IsNotEmpty() @MaxLength(200)` |
| `status` | `string` | `@IsIn(['active', 'inactive', 'completed', 'cancelled'])` |
| `content` | `Record< string, unknown >` | `@IsObject()` |

## WorkspaceSchedulesDto

[WorkspaceSchedulesDto](../../src/modules/workspace/workspace.dto.ts#L47).

| Field | Type | Validator / transformation |
|---|---|---|
| `schedules` | `CreateScheduleDto[]` | `@IsArray() @ArrayMinSize(1) @ArrayMaxSize(104) @ValidateNested({ each: true }) @Type(() => CreateScheduleDto)` |

## WorkspaceNotifyDto

[WorkspaceNotifyDto](../../src/modules/workspace/workspace.dto.ts#L56).

| Field | Type | Validator / transformation |
|---|---|---|
| `staffId?` | `string` | `@IsOptional() @IsUUID()` |
| `studentId?` | `string` | `@IsOptional() @IsUUID()` |
| `classId?` | `string` | `@IsOptional() @IsUUID()` |
| `title` | `string` | `@IsString() @IsNotEmpty() @MaxLength(200)` |
| `content` | `string` | `@IsString() @IsNotEmpty() @MaxLength(10000)` |

## CreateZoomTokenDto

[CreateZoomTokenDto](../../src/modules/zoom-token/dto/create-zoom-token.dto.ts#L12).

| Field | Type | Validator / transformation |
|---|---|---|
| `sessionName` | `string` | `@IsString() @IsNotEmpty() @MaxLength(200)` |
| `role` | `number` | `@IsInt() @Min(0) @Max(1)` |
| `userIdentity?` | `string` | `@IsOptional() @IsString() @MaxLength(36)` |

## ZoomTokenResponseDto

[ZoomTokenResponseDto](../../src/modules/zoom-token/dto/zoom-token-response.dto.ts#L3).

| Field | Type | Validator / transformation |
|---|---|---|
| `token` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `sdkKey` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
| `expiresAt` | `string` | `Không có validator cục bộ; xem base/inferred usage` |
