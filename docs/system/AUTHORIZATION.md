# Module Inventory

Ngày phân tích: 04/11/2026. Phạm vi: checkout hiện tại, không phải chứng nhận production. [Nguồn composition root](../../src/app.module.ts).

## Cách đọc trạng thái

66 module khai báo và reachable từ AppModule; 62 module trong `src/modules`, 4 module composition/hạ tầng. `COMPLETE` nghĩa là có đường gọi và triển khai tương đối đủ cho capability đang mô tả, không xác nhận toàn bộ kỳ vọng sản phẩm hoặc vận hành. `PARTIAL` có giới hạn cụ thể ở dưới. `UNUSED` chỉ áp dụng khi có bằng chứng không được composition root sử dụng; không có module nào thuộc nhóm này. `LEGACY` và `UNKNOWN` dành cho thành phần có bằng chứng tương ứng, không gán theo tên.

| Module | Business Domain | Entities | Services | Dependencies | Status |
|---|---|---|---|---|---|
| [AppModule](../../src/app.module.ts#L29) | Bootstrap và global providers |  | `AppService` | BranchScopeModule, RealtimeModule, CrmModule, AuthModule, DashboardModule, PotentialCandidateModule, ZoomTokenModule, LiveClassroomModule, StudentImportModule, PortalModule, SystemSettingsModule, WorkspaceModule, LessonLibraryModule, BranchModule, RoomModule, CourseModule, DepartmentModule, PositionModule, SpecialtyModule, StaffModule, StaffCertificateModule, StudentModule, StudentGuardianModule, CandidateAppointmentModule, ClassModule, ClassRoomModule, ClassStaffModule, ClassWeeklyScheduleModule, EnrollmentModule, StudentStatusHistoryModule, ScheduleModule, AttendanceRecordModule, HomeworkModule, HomeworkSubmissionModule, ScoreModule, StudentCertificateModule, DocumentModule, ClassDocumentModule, FinanceTransactionModule, PaymentModule, ReceiptModule, RefundModule, DebtScheduleModule, PromotionModule, VoucherModule, ScholarshipModule, TransactionPromotionModule, TransactionVoucherModule, TransactionScholarshipModule, ManualDiscountModule, QrPaymentModule, UserAccountModule, AuthSessionModule, RoleModule, PermissionModule, UserRoleModule, RolePermissionModule, NotificationModule, MessageJobModule, MessageChannelModule, MessageRecipientModule, FileObjectModule, AuditLogModule | COMPLETE |
| [ShiftReportModule](../../src/modules/shift-report/shift-report.module.ts) | Phase 1 foundation only | ShiftReportTemplateEntity, ShiftReportEntity, ShiftReportRevisionEntity | Chưa có service/controller | TypeOrmModule.forFeature | PARTIAL |
| [BranchScopeModule](../../src/common/branch-scope/branch-scope.module.ts#L3) | Transaction context và PostgreSQL RLS |  | `BranchTransactionService` |  | COMPLETE |
| [CrmModule](../../src/crm/crm.module.ts#L5) | CRUD registry và quy tắc liên resource |  | `CrmSeedService`, `CrmService` |  | COMPLETE |
| [AttendanceRecordModule](../../src/modules/attendance-record/attendance-record.module.ts#L8) | Ghi nhận có mặt | `AttendanceRecordEntity` | `AttendanceRecordService` | CrmModule | COMPLETE |
| [AuditLogModule](../../src/modules/audit-log/audit-log.module.ts#L8) | Nhật ký thay đổi | `AuditLogEntity` | `AuditLogService` | CrmModule | COMPLETE |
| [AuthModule](../../src/modules/auth/auth.module.ts#L8) | Đăng nhập và thu hồi phiên |  | `AuthService` |  | COMPLETE |
| [AuthSessionModule](../../src/modules/auth-session/auth-session.module.ts#L8) | Phiên đăng nhập | `AuthSessionEntity` | `AuthSessionService` | CrmModule | PARTIAL |
| [BranchModule](../../src/modules/branch/branch.module.ts#L8) | Cơ sở | `BranchEntity` | `BranchService` | CrmModule | COMPLETE |
| [CandidateAppointmentModule](../../src/modules/candidate-appointment/candidate-appointment.module.ts#L7) | Lịch hẹn ứng viên | `CandidateAppointmentEntity` | `CandidateAppointmentService` |  | COMPLETE |
| [ClassModule](../../src/modules/class/class.module.ts#L8) | Lớp học | `ClassEntity` | `ClassService` | CrmModule | COMPLETE |
| [ClassDocumentModule](../../src/modules/class-document/class-document.module.ts#L8) | Gán tài liệu cho lớp | `ClassDocumentEntity` | `ClassDocumentService` | CrmModule | COMPLETE |
| [ClassRoomModule](../../src/modules/class-room/class-room.module.ts#L8) | Phòng học của lớp | `ClassRoomEntity` | `ClassRoomService` | CrmModule | COMPLETE |
| [ClassStaffModule](../../src/modules/class-staff/class-staff.module.ts#L8) | Phân công nhân sự lớp | `ClassStaffEntity` | `ClassStaffService` | CrmModule | COMPLETE |
| [ClassWeeklyScheduleModule](../../src/modules/class-weekly-schedule/class-weekly-schedule.module.ts#L8) | Lịch học hàng tuần | `ClassWeeklyScheduleEntity` | `ClassWeeklyScheduleService` | CrmModule | COMPLETE |
| [CourseModule](../../src/modules/course/course.module.ts#L8) | Khóa học | `CourseEntity` | `CourseService` | CrmModule | COMPLETE |
| [DashboardModule](../../src/modules/dashboard/dashboard.module.ts#L6) | Tổng hợp dashboard và sales |  | `CrmDashboardService`, `DashboardService` |  | COMPLETE |
| [DebtScheduleModule](../../src/modules/debt-schedule/debt-schedule.module.ts#L8) | Lịch công nợ | `DebtScheduleEntity` | `DebtScheduleService` | CrmModule | COMPLETE |
| [DepartmentModule](../../src/modules/department/department.module.ts#L8) | Bộ phận | `DepartmentEntity` | `DepartmentService` | CrmModule | COMPLETE |
| [DocumentModule](../../src/modules/document/document.module.ts#L8) | Tài liệu | `DocumentEntity` | `DocumentService` | CrmModule | COMPLETE |
| [EnrollmentModule](../../src/modules/enrollment/enrollment.module.ts#L8) | Ghi danh | `EnrollmentEntity` | `EnrollmentService` | CrmModule | COMPLETE |
| [FileObjectModule](../../src/modules/file-object/file-object.module.ts#L8) | Tệp tin | `FileObjectEntity` | `FileObjectService` | CrmModule | COMPLETE |
| [FinanceTransactionModule](../../src/modules/finance-transaction/finance-transaction.module.ts#L8) | Khoản phải thu | `FinanceTransactionEntity` | `FinanceTransactionService` | CrmModule | COMPLETE |
| [HomeworkModule](../../src/modules/homework/homework.module.ts#L8) | Bài tập | `HomeworkEntity` | `HomeworkService` | CrmModule | COMPLETE |
| [HomeworkSubmissionModule](../../src/modules/homework-submission/homework-submission.module.ts#L8) | Bài nộp | `HomeworkSubmissionEntity` | `HomeworkSubmissionService` | CrmModule | COMPLETE |
| [LessonLibraryModule](../../src/modules/lesson-library/lesson-library.module.ts#L5) | Thư viện bài giảng và asset | `LibraryLessonEntity`, `LibraryAssetEntity` | `LessonLibraryService`, `PortalService` |  | COMPLETE |
| [LiveClassroomModule](../../src/modules/live-classroom/live-classroom.module.ts#L14) | Lịch online, quyền participant, whiteboard | `ClassroomParticipantPermissionEntity` | `LiveClassroomService` | RealtimeModule, LiveKitModule | COMPLETE |
| [LiveKitModule](../../src/modules/livekit/livekit.module.ts#L19) | Media room, webhook và lịch sử phiên | `LiveKitParticipantSessionEntity`, `LiveKitRecordingEntity`, `LiveKitSessionEntity` | `LiveKitSessionStoreService`, `LiveKitWebhookService`, `LiveKitService` |  | COMPLETE |
| [ManualDiscountModule](../../src/modules/manual-discount/manual-discount.module.ts#L8) | Giảm giá thủ công | `ManualDiscountEntity` | `ManualDiscountService` | CrmModule | COMPLETE |
| [MessageChannelModule](../../src/modules/message-channel/message-channel.module.ts#L8) | Kênh gửi tin | `MessageChannelEntity` | `MessageChannelService` | CrmModule | PARTIAL |
| [MessageJobModule](../../src/modules/message-job/message-job.module.ts#L8) | Tác vụ gửi tin | `MessageJobEntity` | `MessageJobService` | CrmModule | PARTIAL |
| [MessageRecipientModule](../../src/modules/message-recipient/message-recipient.module.ts#L8) | Người nhận tin | `MessageRecipientEntity` | `MessageRecipientService` | CrmModule | PARTIAL |
| [NotificationModule](../../src/modules/notification/notification.module.ts#L8) | Thông báo | `NotificationEntity` | `NotificationService` | CrmModule | COMPLETE |
| [PaymentModule](../../src/modules/payment/payment.module.ts#L8) | Thanh toán | `PaymentEntity` | `PaymentService` | CrmModule | COMPLETE |
| [PermissionModule](../../src/modules/permission/permission.module.ts#L8) | Quyền | `PermissionEntity` | `PermissionService` | CrmModule | COMPLETE |
| [PortalModule](../../src/modules/portal/portal.module.ts#L14) | Cổng Teacher/Student, giáo án, quiz, E-learning | `PortalRecordEntity` | `ElearningService`, `LessonPlanService`, `LessonProgressService`, `PortalService` | RealtimeModule | COMPLETE |
| [PositionModule](../../src/modules/position/position.module.ts#L8) | Chức vụ | `PositionEntity` | `PositionService` | CrmModule | COMPLETE |
| [PotentialCandidateModule](../../src/modules/potential-candidate/potential-candidate.module.ts#L5) | Ứng viên từ hồ sơ student |  | `PotentialCandidateService` |  | COMPLETE |
| [PromotionModule](../../src/modules/promotion/promotion.module.ts#L8) | Khuyến mãi | `PromotionEntity` | `PromotionService` | CrmModule | COMPLETE |
| [QrPaymentModule](../../src/modules/qr-payment/qr-payment.module.ts#L8) | Thanh toán QR | `QrPaymentEntity` | `QrPaymentService` | CrmModule | PARTIAL |
| [ReceiptModule](../../src/modules/receipt/receipt.module.ts#L8) | Phiếu thu | `ReceiptEntity` | `ReceiptService` | CrmModule | COMPLETE |
| [RefundModule](../../src/modules/refund/refund.module.ts#L8) | Hoàn tiền | `RefundEntity` | `RefundService` | CrmModule | COMPLETE |
| [RoleModule](../../src/modules/role/role.module.ts#L8) | Vai trò | `RoleEntity` | `RoleService` | CrmModule | COMPLETE |
| [RolePermissionModule](../../src/modules/role-permission/role-permission.module.ts#L8) | Gán quyền | `RolePermissionEntity` | `RolePermissionService` | CrmModule | COMPLETE |
| [RoomModule](../../src/modules/room/room.module.ts#L8) | Phòng học | `RoomEntity` | `RoomService` | CrmModule | COMPLETE |
| [ScheduleModule](../../src/modules/schedule/schedule.module.ts#L8) | Buổi học | `ScheduleEntity` | `ScheduleService` | CrmModule | COMPLETE |
| [ScholarshipModule](../../src/modules/scholarship/scholarship.module.ts#L8) | Học bổng | `ScholarshipEntity` | `ScholarshipService` | CrmModule | COMPLETE |
| [ScoreModule](../../src/modules/score/score.module.ts#L8) | Điểm số | `ScoreEntity` | `ScoreService` | CrmModule | COMPLETE |
| [SpecialtyModule](../../src/modules/specialty/specialty.module.ts#L8) | Chuyên môn | `SpecialtyEntity` | `SpecialtyService` | CrmModule | COMPLETE |
| [StaffModule](../../src/modules/staff/staff.module.ts#L8) | Nhân sự | `StaffEntity` | `StaffService` | CrmModule | COMPLETE |
| [StaffCertificateModule](../../src/modules/staff-certificate/staff-certificate.module.ts#L8) | Chứng chỉ nhân sự | `StaffCertificateEntity` | `StaffCertificateService` | CrmModule | COMPLETE |
| [StudentModule](../../src/modules/student/student.module.ts#L11) | Học viên | `StudentEntity` | `StudentOperationsService`, `StudentProfileService`, `StudentService` | CrmModule, StudentImportModule | COMPLETE |
| [StudentCertificateModule](../../src/modules/student-certificate/student-certificate.module.ts#L8) | Chứng chỉ học viên | `StudentCertificateEntity` | `StudentCertificateService` | CrmModule | COMPLETE |
| [StudentGuardianModule](../../src/modules/student-guardian/student-guardian.module.ts#L8) | Người giám hộ | `StudentGuardianEntity` | `StudentGuardianService` | CrmModule | COMPLETE |
| [StudentImportModule](../../src/modules/student-import/student-import.module.ts#L14) | Import Excel học viên và công nợ |  | `StudentImportService` | CrmModule | PARTIAL |
| [StudentStatusHistoryModule](../../src/modules/student-status-history/student-status-history.module.ts#L8) | Lịch sử trạng thái học viên | `StudentStatusHistoryEntity` | `StudentStatusHistoryService` | CrmModule | COMPLETE |
| [SystemSettingsModule](../../src/modules/system-settings/system-settings.module.ts#L4) | Nhân sự, account, roles và permissions |  | `SystemSettingsService` |  | COMPLETE |
| [TransactionPromotionModule](../../src/modules/transaction-promotion/transaction-promotion.module.ts#L8) | Áp dụng khuyến mãi | `TransactionPromotionEntity` | `TransactionPromotionService` | CrmModule | COMPLETE |
| [TransactionScholarshipModule](../../src/modules/transaction-scholarship/transaction-scholarship.module.ts#L8) | Áp dụng học bổng | `TransactionScholarshipEntity` | `TransactionScholarshipService` | CrmModule | COMPLETE |
| [TransactionVoucherModule](../../src/modules/transaction-voucher/transaction-voucher.module.ts#L8) | Áp dụng voucher | `TransactionVoucherEntity` | `TransactionVoucherService` | CrmModule | COMPLETE |
| [UserAccountModule](../../src/modules/user-account/user-account.module.ts#L8) | Tài khoản | `UserAccountEntity` | `UserAccountService` | CrmModule | COMPLETE |
| [UserRoleModule](../../src/modules/user-role/user-role.module.ts#L8) | Gán vai trò | `UserRoleEntity` | `UserRoleService` | CrmModule | COMPLETE |
| [VoucherModule](../../src/modules/voucher/voucher.module.ts#L8) | Voucher | `VoucherEntity` | `VoucherService` | CrmModule | COMPLETE |
| [WorkspaceModule](../../src/modules/workspace/workspace.module.ts#L4) | CRM workflows, marketing, chăm sóc, báo cáo | `WorkspaceRecordEntity` | `WorkspaceService` |  | COMPLETE |
| [ZoomTokenModule](../../src/modules/zoom-token/zoom-token.module.ts#L5) | Cấp token Zoom Video SDK |  | `ZoomTokenService` |  | PARTIAL |
| [RealtimeModule](../../src/realtime/realtime.module.ts#L6) | Phát hiện thay đổi và đồng bộ Socket.IO |  |  | BranchScopeModule | COMPLETE |

## AppModule

[AppModule](../../src/app.module.ts#L29) — Bootstrap và global providers.

- Imports: `[ ConfigModule.forRoot({ isGlobal: true }), TypeOrmModule.forRoot(dataSourceOptions), BranchScopeModule, RealtimeModule, CrmModule, AuthModule, DashboardModule, PotentialCandidateModule, ZoomTokenModule, LiveClassroomModule, StudentImportModule, PortalModule, SystemSettingsModule, WorkspaceModule, LessonLibraryModule, ...CRM_MODULES, ]`.
- Providers: `[ AppService, { provide: APP_INTERCEPTOR, useClass: BranchScopeInterceptor }, { provide: APP_INTERCEPTOR, useClass: ResourceChangesInterceptor }, { provide: APP_GUARD, useClass: AuthGuard }, { provide: APP_GUARD, useClass: PermissionGuard }, { provide: APP_FILTER, useClass: AllExceptionsFilter }, ]`.
- Exports: `[]`.
- Controllers: [AppController](../../src/app.controller.ts#L5).
- Entities trong domain: Không sở hữu entity riêng; xem repositories dưới đây.
- DTO: Không có DTO class cục bộ; dùng type/DTO từ module khác khi có.
- Module import trực tiếp: Composition root.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Đăng ký RequestLoggerMiddleware và exception filter.

[AppService](../../src/app.service.ts#L3): repositories/dependencies `không có constructor`. Có triển khai riêng; bản đồ phương thức dưới đây dùng để truy vết, nghiệp vụ xem BUSINESS_FLOWS.md.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `getHello` | [source](../../src/app.service.ts#L5) | local/helper/manager trong thân method |

## BranchScopeModule

[BranchScopeModule](../../src/common/branch-scope/branch-scope.module.ts#L3) — Transaction context và PostgreSQL RLS.

- Imports: `[]`.
- Providers: `[BranchTransactionService]`.
- Exports: `[BranchTransactionService]`.
- Controllers: Không khai báo.
- Entities trong domain: Không sở hữu entity riêng; xem repositories dưới đây.
- DTO: Không có DTO class cục bộ; dùng type/DTO từ module khác khi có.
- Module import trực tiếp: `AppModule`, `RealtimeModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[BranchTransactionService](../../src/common/branch-scope/branch-transaction.service.ts#L6): repositories/dependencies `db: DataSource`. Có triển khai riêng; bản đồ phương thức dưới đây dùng để truy vết, nghiệp vụ xem BUSINESS_FLOWS.md.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `onModuleInit` | [source](../../src/common/branch-scope/branch-transaction.service.ts#L16) | current.getStore |
| `run` | [source](../../src/common/branch-scope/branch-transaction.service.ts#L38) | current.getStore, current.run |

## CrmModule

[CrmModule](../../src/crm/crm.module.ts#L5) — CRUD registry và quy tắc liên resource.

- Imports: `[]`.
- Providers: `[CrmService, CrmSeedService]`.
- Exports: `[CrmService]`.
- Controllers: Không khai báo.
- Entities trong domain: Không sở hữu entity riêng; xem repositories dưới đây.
- DTO: Không có DTO class cục bộ; dùng type/DTO từ module khác khi có.
- Module import trực tiếp: `AppModule`, `AttendanceRecordModule`, `AuditLogModule`, `AuthSessionModule`, `BranchModule`, `ClassModule`, `ClassDocumentModule`, `ClassRoomModule`, `ClassStaffModule`, `ClassWeeklyScheduleModule`, `CourseModule`, `DebtScheduleModule`, `DepartmentModule`, `DocumentModule`, `EnrollmentModule`, `FileObjectModule`, `FinanceTransactionModule`, `HomeworkModule`, `HomeworkSubmissionModule`, `ManualDiscountModule`, `MessageChannelModule`, `MessageJobModule`, `MessageRecipientModule`, `NotificationModule`, `PaymentModule`, `PermissionModule`, `PositionModule`, `PromotionModule`, `QrPaymentModule`, `ReceiptModule`, `RefundModule`, `RoleModule`, `RolePermissionModule`, `RoomModule`, `ScheduleModule`, `ScholarshipModule`, `ScoreModule`, `SpecialtyModule`, `StaffModule`, `StaffCertificateModule`, `StudentModule`, `StudentCertificateModule`, `StudentGuardianModule`, `StudentImportModule`, `StudentStatusHistoryModule`, `TransactionPromotionModule`, `TransactionScholarshipModule`, `TransactionVoucherModule`, `UserAccountModule`, `UserRoleModule`, `VoucherModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[CrmSeedService](../../src/crm/crm-seed.service.ts#L6): repositories/dependencies `dataSource: DataSource`. Có triển khai riêng; bản đồ phương thức dưới đây dùng để truy vết, nghiệp vụ xem BUSINESS_FLOWS.md.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `onApplicationBootstrap` | [source](../../src/crm/crm-seed.service.ts#L10) | dataSource.transaction |

[CrmService](../../src/crm/crm.service.ts#L35): repositories/dependencies `dataSource: DataSource`. Có triển khai riêng; bản đồ phương thức dưới đây dùng để truy vết, nghiệp vụ xem BUSINESS_FLOWS.md.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `createClassTeacher` | [source](../../src/crm/crm.service.ts#L38) | local/helper/manager trong thân method |
| `classPlanPreview` | [source](../../src/crm/crm.service.ts#L145) | local/helper/manager trong thân method |
| `previewClassPlan` | [source](../../src/crm/crm.service.ts#L183) | local/helper/manager trong thân method |
| `convertClassPlan` | [source](../../src/crm/crm.service.ts#L188) | local/helper/manager trong thân method |
| `lockScheduleResources` | [source](../../src/crm/crm.service.ts#L304) | local/helper/manager trong thân method |
| `createSchedules` | [source](../../src/crm/crm.service.ts#L323) | local/helper/manager trong thân method |
| `create` | [source](../../src/crm/crm.service.ts#L344) | local/helper/manager trong thân method |
| `createStudentAccount` | [source](../../src/crm/crm.service.ts#L473) | local/helper/manager trong thân method |
| `createLinkedTeacherAccount` | [source](../../src/crm/crm.service.ts#L514) | local/helper/manager trong thân method |
| `createLinkedStudentAccount` | [source](../../src/crm/crm.service.ts#L552) | local/helper/manager trong thân method |
| `findAll` | [source](../../src/crm/crm.service.ts#L588) | local/helper/manager trong thân method |
| `findOne` | [source](../../src/crm/crm.service.ts#L658) | local/helper/manager trong thân method |
| `update` | [source](../../src/crm/crm.service.ts#L670) | local/helper/manager trong thân method |
| `remove` | [source](../../src/crm/crm.service.ts#L783) | local/helper/manager trong thân method |
| `getDefinition` | [source](../../src/crm/crm.service.ts#L798) | local/helper/manager trong thân method |
| `accountEmail` | [source](../../src/crm/crm.service.ts#L806) | local/helper/manager trong thân method |
| `assertAccountEmailAvailable` | [source](../../src/crm/crm.service.ts#L812) | local/helper/manager trong thân method |
| `preparePayload` | [source](../../src/crm/crm.service.ts#L826) | local/helper/manager trong thân method |
| `validateValue` | [source](../../src/crm/crm.service.ts#L905) | local/helper/manager trong thân method |
| `ensureScheduleAvailable` | [source](../../src/crm/crm.service.ts#L960) | local/helper/manager trong thân method |
| `ensureForeignKeys` | [source](../../src/crm/crm.service.ts#L1000) | local/helper/manager trong thân method |
| `validateBusinessRules` | [source](../../src/crm/crm.service.ts#L1022) | local/helper/manager trong thân method |
| `recalculateFromResource` | [source](../../src/crm/crm.service.ts#L1075) | local/helper/manager trong thân method |
| `recalculateFinance` | [source](../../src/crm/crm.service.ts#L1101) | local/helper/manager trong thân method |
| `deletePolymorphicReferences` | [source](../../src/crm/crm.service.ts#L1165) | local/helper/manager trong thân method |
| `toResponse` | [source](../../src/crm/crm.service.ts#L1178) | local/helper/manager trong thân method |
| `getRepository` | [source](../../src/crm/crm.service.ts#L1186) | local/helper/manager trong thân method |
| `execute` | [source](../../src/crm/crm.service.ts#L1192) | dataSource.transaction |

## AttendanceRecordModule

[AttendanceRecordModule](../../src/modules/attendance-record/attendance-record.module.ts#L8) — Ghi nhận có mặt.

- Imports: `[TypeOrmModule.forFeature([AttendanceRecordEntity]), CrmModule]`.
- Providers: `[AttendanceRecordService]`.
- Exports: `[AttendanceRecordService]`.
- Controllers: [AttendanceRecordController](../../src/modules/attendance-record/attendance-record.controller.ts#L33).
- Entities trong domain: [AttendanceRecordEntity](../../src/modules/attendance-record/attendance-record.entity.ts#L6).
- DTO: [AttendanceRecordResponseDto](../../src/modules/attendance-record/dto/attendance-record.dto.ts#L5), [AttendanceRecordListResponseDto](../../src/modules/attendance-record/dto/attendance-record.dto.ts#L16), [CreateAttendanceRecordDto](../../src/modules/attendance-record/dto/create-attendance-record.dto.ts#L4), [UpdateAttendanceRecordDto](../../src/modules/attendance-record/dto/create-attendance-record.dto.ts#L21), [GetAttendanceRecordDto](../../src/modules/attendance-record/dto/get-attendance-record.dto.ts#L5).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[AttendanceRecordService](../../src/modules/attendance-record/attendance-record.service.ts#L13): repositories/dependencies `attendanceRecordRepo: Repository<AttendanceRecordEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/attendance-record/attendance-record.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/attendance-record/attendance-record.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/attendance-record/attendance-record.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/attendance-record/attendance-record.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/attendance-record/attendance-record.service.ts#L37) | crmService.remove |

## AuditLogModule

[AuditLogModule](../../src/modules/audit-log/audit-log.module.ts#L8) — Nhật ký thay đổi.

- Imports: `[TypeOrmModule.forFeature([AuditLogEntity]), CrmModule]`.
- Providers: `[AuditLogService]`.
- Exports: `[AuditLogService]`.
- Controllers: [AuditLogController](../../src/modules/audit-log/audit-log.controller.ts#L33).
- Entities trong domain: [AuditLogEntity](../../src/modules/audit-log/audit-log.entity.ts#L5).
- DTO: [AuditLogResponseDto](../../src/modules/audit-log/dto/audit-log.dto.ts#L5), [AuditLogListResponseDto](../../src/modules/audit-log/dto/audit-log.dto.ts#L28), [CreateAuditLogDto](../../src/modules/audit-log/dto/create-audit-log.dto.ts#L4), [UpdateAuditLogDto](../../src/modules/audit-log/dto/create-audit-log.dto.ts#L41), [GetAuditLogDto](../../src/modules/audit-log/dto/get-audit-log.dto.ts#L5).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[AuditLogService](../../src/modules/audit-log/audit-log.service.ts#L13): repositories/dependencies `auditLogRepo: Repository<AuditLogEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/audit-log/audit-log.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/audit-log/audit-log.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/audit-log/audit-log.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/audit-log/audit-log.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/audit-log/audit-log.service.ts#L37) | crmService.remove |

## AuthModule

[AuthModule](../../src/modules/auth/auth.module.ts#L8) — Đăng nhập và thu hồi phiên.

- Imports: `[TypeOrmModule.forFeature([UserAccountEntity, UserRoleEntity])]`.
- Providers: `[AuthService]`.
- Exports: `[AuthService]`.
- Controllers: [AuthController](../../src/modules/auth/auth.controller.ts#L27).
- Entities trong domain: Không sở hữu entity riêng; xem repositories dưới đây.
- DTO: [ChangeStudentPasswordDto](../../src/modules/auth/dto/change-student-password.dto.ts#L3), [LoginResponseDto](../../src/modules/auth/dto/login-response.dto.ts#L4), [StaffLoginResponseDto](../../src/modules/auth/dto/login-response.dto.ts#L24), [StudentLoginResponseDto](../../src/modules/auth/dto/login-response.dto.ts#L32), [LoginDto](../../src/modules/auth/dto/login.dto.ts#L5).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[AuthService](../../src/modules/auth/auth.service.ts#L24): repositories/dependencies `userRepo: Repository<UserAccountEntity>; userRoleRepo: Repository<UserRoleEntity>`. Có triển khai riêng; bản đồ phương thức dưới đây dùng để truy vết, nghiệp vụ xem BUSINESS_FLOWS.md.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `securityCapabilities` | [source](../../src/modules/auth/auth.service.ts#L33) | local/helper/manager trong thân method |
| `changeStudentPassword` | [source](../../src/modules/auth/auth.service.ts#L54) | userRepo.update |
| `login` | [source](../../src/modules/auth/auth.service.ts#L92) | userRoleRepo.find |
| `studentLogin` | [source](../../src/modules/auth/auth.service.ts#L135) | local/helper/manager trong thân method |
| `staffLogin` | [source](../../src/modules/auth/auth.service.ts#L173) | userRoleRepo.find |
| `createLoginResponse` | [source](../../src/modules/auth/auth.service.ts#L231) | userRepo.update |
| `resolveUserType` | [source](../../src/modules/auth/auth.service.ts#L275) | local/helper/manager trong thân method |

## AuthSessionModule

[AuthSessionModule](../../src/modules/auth-session/auth-session.module.ts#L8) — Phiên đăng nhập.

- Imports: `[TypeOrmModule.forFeature([AuthSessionEntity]), CrmModule]`.
- Providers: `[AuthSessionService]`.
- Exports: `[AuthSessionService]`.
- Controllers: [AuthSessionController](../../src/modules/auth-session/auth-session.controller.ts#L33).
- Entities trong domain: [AuthSessionEntity](../../src/modules/auth-session/auth-session.entity.ts#L5).
- DTO: [AuthSessionResponseDto](../../src/modules/auth-session/dto/auth-session.dto.ts#L5), [AuthSessionListResponseDto](../../src/modules/auth-session/dto/auth-session.dto.ts#L22), [CreateAuthSessionDto](../../src/modules/auth-session/dto/create-auth-session.dto.ts#L4), [UpdateAuthSessionDto](../../src/modules/auth-session/dto/create-auth-session.dto.ts#L40), [GetAuthSessionDto](../../src/modules/auth-session/dto/get-auth-session.dto.ts#L5).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[AuthSessionService](../../src/modules/auth-session/auth-session.service.ts#L13): repositories/dependencies `authSessionRepo: Repository<AuthSessionEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/auth-session/auth-session.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/auth-session/auth-session.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/auth-session/auth-session.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/auth-session/auth-session.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/auth-session/auth-session.service.ts#L37) | crmService.remove |

Giới hạn PARTIAL: CRUD lưu refresh-token hash tồn tại; login không tạo auth_session và chưa có refresh/logout/revoke flow tích hợp.

## BranchModule

[BranchModule](../../src/modules/branch/branch.module.ts#L8) — Cơ sở.

- Imports: `[TypeOrmModule.forFeature([BranchEntity]), CrmModule]`.
- Providers: `[BranchService]`.
- Exports: `[BranchService]`.
- Controllers: [BranchController](../../src/modules/branch/branch.controller.ts#L27).
- Entities trong domain: [BranchEntity](../../src/modules/branch/branch.entity.ts#L4).
- DTO: [BranchResponseDto](../../src/modules/branch/dto/branch.dto.ts#L5), [BranchListResponseDto](../../src/modules/branch/dto/branch.dto.ts#L19), [CreateBranchDto](../../src/modules/branch/dto/create-branch.dto.ts#L4), [UpdateBranchDto](../../src/modules/branch/dto/create-branch.dto.ts#L26), [GetBranchDto](../../src/modules/branch/dto/get-branch.dto.ts#L5).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[BranchService](../../src/modules/branch/branch.service.ts#L10): repositories/dependencies `branchRepo: Repository<BranchEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/branch/branch.service.ts#L18) | crmService.create |
| `findAll` | [source](../../src/modules/branch/branch.service.ts#L22) | crmService.findAll |
| `findOne` | [source](../../src/modules/branch/branch.service.ts#L26) | crmService.findOne |
| `update` | [source](../../src/modules/branch/branch.service.ts#L30) | crmService.update |
| `remove` | [source](../../src/modules/branch/branch.service.ts#L34) | crmService.remove |

## CandidateAppointmentModule

[CandidateAppointmentModule](../../src/modules/candidate-appointment/candidate-appointment.module.ts#L7) — Lịch hẹn ứng viên.

- Imports: `[TypeOrmModule.forFeature([CandidateAppointmentEntity])]`.
- Providers: `[CandidateAppointmentService]`.
- Exports: `[CandidateAppointmentService]`.
- Controllers: [CandidateAppointmentController](../../src/modules/candidate-appointment/candidate-appointment.controller.ts#L36).
- Entities trong domain: [CandidateAppointmentEntity](../../src/modules/candidate-appointment/candidate-appointment.entity.ts#L8).
- DTO: [CandidateAppointmentResponseDto](../../src/modules/candidate-appointment/dto/candidate-appointment.dto.ts#L5), [CandidateAppointmentListResponseDto](../../src/modules/candidate-appointment/dto/candidate-appointment.dto.ts#L34), [CreateCandidateAppointmentDto](../../src/modules/candidate-appointment/dto/create-candidate-appointment.dto.ts#L8), [UpdateCandidateAppointmentDto](../../src/modules/candidate-appointment/dto/create-candidate-appointment.dto.ts#L52), [GetCandidateAppointmentDto](../../src/modules/candidate-appointment/dto/get-candidate-appointment.dto.ts#L16).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[CandidateAppointmentService](../../src/modules/candidate-appointment/candidate-appointment.service.ts#L27): repositories/dependencies `appointmentRepo: Repository<CandidateAppointmentEntity>`. Có triển khai riêng; bản đồ phương thức dưới đây dùng để truy vết, nghiệp vụ xem BUSINESS_FLOWS.md.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/candidate-appointment/candidate-appointment.service.ts#L34) | appointmentRepo.create, appointmentRepo.save |
| `findAll` | [source](../../src/modules/candidate-appointment/candidate-appointment.service.ts#L57) | local/helper/manager trong thân method |
| `findOne` | [source](../../src/modules/candidate-appointment/candidate-appointment.service.ts#L124) | local/helper/manager trong thân method |
| `update` | [source](../../src/modules/candidate-appointment/candidate-appointment.service.ts#L130) | appointmentRepo.save |
| `remove` | [source](../../src/modules/candidate-appointment/candidate-appointment.service.ts#L164) | appointmentRepo.remove |
| `resolveIdentity` | [source](../../src/modules/candidate-appointment/candidate-appointment.service.ts#L173) | local/helper/manager trong thân method |
| `resolveBranch` | [source](../../src/modules/candidate-appointment/candidate-appointment.service.ts#L211) | local/helper/manager trong thân method |
| `ensureBranchAccess` | [source](../../src/modules/candidate-appointment/candidate-appointment.service.ts#L216) | local/helper/manager trong thân method |
| `getAppointment` | [source](../../src/modules/candidate-appointment/candidate-appointment.service.ts#L236) | appointmentRepo.findOneBy |
| `parseMetadata` | [source](../../src/modules/candidate-appointment/candidate-appointment.service.ts#L244) | local/helper/manager trong thân method |
| `toResponse` | [source](../../src/modules/candidate-appointment/candidate-appointment.service.ts#L257) | local/helper/manager trong thân method |

## ClassModule

[ClassModule](../../src/modules/class/class.module.ts#L8) — Lớp học.

- Imports: `[TypeOrmModule.forFeature([ClassEntity]), CrmModule]`.
- Providers: `[ClassService]`.
- Exports: `[ClassService]`.
- Controllers: [ClassController](../../src/modules/class/class.controller.ts#L33).
- Entities trong domain: [ClassEntity](../../src/modules/class/class.entity.ts#L6).
- DTO: [ClassStatisticsDto](../../src/modules/class/dto/class-summary.dto.ts#L3), [MonthlyClassDto](../../src/modules/class/dto/class-summary.dto.ts#L10), [ClassStatusDistributionDto](../../src/modules/class/dto/class-summary.dto.ts#L15), [ClassChartsDto](../../src/modules/class/dto/class-summary.dto.ts#L21), [ClassSummaryResponseDto](../../src/modules/class/dto/class-summary.dto.ts#L29), [ClassResponseDto](../../src/modules/class/dto/class.dto.ts#L5), [ClassListResponseDto](../../src/modules/class/dto/class.dto.ts#L41), [ClassWeeklyInputDto](../../src/modules/class/dto/create-class.dto.ts#L5), [ConvertClassPlanDto](../../src/modules/class/dto/create-class.dto.ts#L10), [QuickClassTeacherDto](../../src/modules/class/dto/create-class.dto.ts#L20), [CreateClassDto](../../src/modules/class/dto/create-class.dto.ts#L52), [UpdateClassDto](../../src/modules/class/dto/create-class.dto.ts#L112), [GetClassDto](../../src/modules/class/dto/get-class.dto.ts#L6).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[ClassService](../../src/modules/class/class.service.ts#L15): repositories/dependencies `classRepo: Repository<ClassEntity>; dataSource: DataSource`. Ủy quyền `create`, `previewClassPlan`, `createClassTeacher`, `convertClassPlan`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/class/class.service.ts#L24) | crmService.create |
| `previewPlan` | [source](../../src/modules/class/class.service.ts#L27) | crmService.previewClassPlan |
| `createTeacher` | [source](../../src/modules/class/class.service.ts#L30) | crmService.createClassTeacher |
| `convertPlan` | [source](../../src/modules/class/class.service.ts#L33) | crmService.convertClassPlan |
| `findAll` | [source](../../src/modules/class/class.service.ts#L37) | crmService.findAll |
| `findOne` | [source](../../src/modules/class/class.service.ts#L41) | crmService.findOne |
| `getSummary` | [source](../../src/modules/class/class.service.ts#L45) | local/helper/manager trong thân method |
| `update` | [source](../../src/modules/class/class.service.ts#L140) | crmService.update |
| `remove` | [source](../../src/modules/class/class.service.ts#L144) | crmService.remove |

## ClassDocumentModule

[ClassDocumentModule](../../src/modules/class-document/class-document.module.ts#L8) — Gán tài liệu cho lớp.

- Imports: `[TypeOrmModule.forFeature([ClassDocumentEntity]), CrmModule]`.
- Providers: `[ClassDocumentService]`.
- Exports: `[ClassDocumentService]`.
- Controllers: [ClassDocumentController](../../src/modules/class-document/class-document.controller.ts#L33).
- Entities trong domain: [ClassDocumentEntity](../../src/modules/class-document/class-document.entity.ts#L6).
- DTO: [ClassDocumentResponseDto](../../src/modules/class-document/dto/class-document.dto.ts#L5), [ClassDocumentListResponseDto](../../src/modules/class-document/dto/class-document.dto.ts#L13), [CreateClassDocumentDto](../../src/modules/class-document/dto/create-class-document.dto.ts#L4), [UpdateClassDocumentDto](../../src/modules/class-document/dto/create-class-document.dto.ts#L16), [GetClassDocumentDto](../../src/modules/class-document/dto/get-class-document.dto.ts#L5).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[ClassDocumentService](../../src/modules/class-document/class-document.service.ts#L13): repositories/dependencies `classDocumentRepo: Repository<ClassDocumentEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/class-document/class-document.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/class-document/class-document.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/class-document/class-document.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/class-document/class-document.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/class-document/class-document.service.ts#L37) | crmService.remove |

## ClassRoomModule

[ClassRoomModule](../../src/modules/class-room/class-room.module.ts#L8) — Phòng học của lớp.

- Imports: `[TypeOrmModule.forFeature([ClassRoomEntity]), CrmModule]`.
- Providers: `[ClassRoomService]`.
- Exports: `[ClassRoomService]`.
- Controllers: [ClassRoomController](../../src/modules/class-room/class-room.controller.ts#L33).
- Entities trong domain: [ClassRoomEntity](../../src/modules/class-room/class-room.entity.ts#L6).
- DTO: [ClassRoomResponseDto](../../src/modules/class-room/dto/class-room.dto.ts#L5), [ClassRoomListResponseDto](../../src/modules/class-room/dto/class-room.dto.ts#L13), [CreateClassRoomDto](../../src/modules/class-room/dto/create-class-room.dto.ts#L4), [UpdateClassRoomDto](../../src/modules/class-room/dto/create-class-room.dto.ts#L16), [GetClassRoomDto](../../src/modules/class-room/dto/get-class-room.dto.ts#L5).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[ClassRoomService](../../src/modules/class-room/class-room.service.ts#L13): repositories/dependencies `classRoomRepo: Repository<ClassRoomEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/class-room/class-room.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/class-room/class-room.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/class-room/class-room.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/class-room/class-room.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/class-room/class-room.service.ts#L37) | crmService.remove |

## ClassStaffModule

[ClassStaffModule](../../src/modules/class-staff/class-staff.module.ts#L8) — Phân công nhân sự lớp.

- Imports: `[TypeOrmModule.forFeature([ClassStaffEntity]), CrmModule]`.
- Providers: `[ClassStaffService]`.
- Exports: `[ClassStaffService]`.
- Controllers: [ClassStaffController](../../src/modules/class-staff/class-staff.controller.ts#L33).
- Entities trong domain: [ClassStaffEntity](../../src/modules/class-staff/class-staff.entity.ts#L6).
- DTO: [ClassStaffResponseDto](../../src/modules/class-staff/dto/class-staff.dto.ts#L5), [ClassStaffListResponseDto](../../src/modules/class-staff/dto/class-staff.dto.ts#L20), [CreateClassStaffDto](../../src/modules/class-staff/dto/create-class-staff.dto.ts#L4), [UpdateClassStaffDto](../../src/modules/class-staff/dto/create-class-staff.dto.ts#L26), [GetClassStaffDto](../../src/modules/class-staff/dto/get-class-staff.dto.ts#L5).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[ClassStaffService](../../src/modules/class-staff/class-staff.service.ts#L13): repositories/dependencies `classStaffRepo: Repository<ClassStaffEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/class-staff/class-staff.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/class-staff/class-staff.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/class-staff/class-staff.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/class-staff/class-staff.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/class-staff/class-staff.service.ts#L37) | crmService.remove |

## ClassWeeklyScheduleModule

[ClassWeeklyScheduleModule](../../src/modules/class-weekly-schedule/class-weekly-schedule.module.ts#L8) — Lịch học hàng tuần.

- Imports: `[TypeOrmModule.forFeature([ClassWeeklyScheduleEntity]), CrmModule]`.
- Providers: `[ClassWeeklyScheduleService]`.
- Exports: `[ClassWeeklyScheduleService]`.
- Controllers: [ClassWeeklyScheduleController](../../src/modules/class-weekly-schedule/class-weekly-schedule.controller.ts#L33).
- Entities trong domain: [ClassWeeklyScheduleEntity](../../src/modules/class-weekly-schedule/class-weekly-schedule.entity.ts#L5).
- DTO: [ClassWeeklyScheduleResponseDto](../../src/modules/class-weekly-schedule/dto/class-weekly-schedule.dto.ts#L5), [ClassWeeklyScheduleListResponseDto](../../src/modules/class-weekly-schedule/dto/class-weekly-schedule.dto.ts#L19), [CreateClassWeeklyScheduleDto](../../src/modules/class-weekly-schedule/dto/create-class-weekly-schedule.dto.ts#L5), [UpdateClassWeeklyScheduleDto](../../src/modules/class-weekly-schedule/dto/create-class-weekly-schedule.dto.ts#L29), [GetClassWeeklyScheduleDto](../../src/modules/class-weekly-schedule/dto/get-class-weekly-schedule.dto.ts#L6).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[ClassWeeklyScheduleService](../../src/modules/class-weekly-schedule/class-weekly-schedule.service.ts#L13): repositories/dependencies `classWeeklyScheduleRepo: Repository<ClassWeeklyScheduleEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/class-weekly-schedule/class-weekly-schedule.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/class-weekly-schedule/class-weekly-schedule.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/class-weekly-schedule/class-weekly-schedule.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/class-weekly-schedule/class-weekly-schedule.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/class-weekly-schedule/class-weekly-schedule.service.ts#L37) | crmService.remove |

## CourseModule

[CourseModule](../../src/modules/course/course.module.ts#L8) — Khóa học.

- Imports: `[TypeOrmModule.forFeature([CourseEntity]), CrmModule]`.
- Providers: `[CourseService]`.
- Exports: `[CourseService]`.
- Controllers: [CourseController](../../src/modules/course/course.controller.ts#L27).
- Entities trong domain: [CourseEntity](../../src/modules/course/course.entity.ts#L4).
- DTO: [CourseResponseDto](../../src/modules/course/dto/course.dto.ts#L5), [CourseListResponseDto](../../src/modules/course/dto/course.dto.ts#L34), [CreateCourseDto](../../src/modules/course/dto/create-course.dto.ts#L5), [UpdateCourseDto](../../src/modules/course/dto/create-course.dto.ts#L55), [GetCourseDto](../../src/modules/course/dto/get-course.dto.ts#L6).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[CourseService](../../src/modules/course/course.service.ts#L10): repositories/dependencies `courseRepo: Repository<CourseEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/course/course.service.ts#L18) | crmService.create |
| `findAll` | [source](../../src/modules/course/course.service.ts#L22) | crmService.findAll |
| `findOne` | [source](../../src/modules/course/course.service.ts#L26) | crmService.findOne |
| `update` | [source](../../src/modules/course/course.service.ts#L30) | crmService.update |
| `remove` | [source](../../src/modules/course/course.service.ts#L34) | crmService.remove |

## DashboardModule

[DashboardModule](../../src/modules/dashboard/dashboard.module.ts#L6) — Tổng hợp dashboard và sales.

- Imports: `[]`.
- Providers: `[DashboardService, CrmDashboardService]`.
- Exports: `[]`.
- Controllers: [DashboardController](../../src/modules/dashboard/dashboard.controller.ts#L23).
- Entities trong domain: Không sở hữu entity riêng; xem repositories dưới đây.
- DTO: [DashboardSummaryDto](../../src/modules/dashboard/dto/admin-dashboard.dto.ts#L3), [RevenuePointDto](../../src/modules/dashboard/dto/admin-dashboard.dto.ts#L16), [FunnelPointDto](../../src/modules/dashboard/dto/admin-dashboard.dto.ts#L21), [DistributionPointDto](../../src/modules/dashboard/dto/admin-dashboard.dto.ts#L27), [BranchDistributionPointDto](../../src/modules/dashboard/dto/admin-dashboard.dto.ts#L32), [StudentDistributionDto](../../src/modules/dashboard/dto/admin-dashboard.dto.ts#L36), [ClassStatusPointDto](../../src/modules/dashboard/dto/admin-dashboard.dto.ts#L47), [TodayWidgetDto](../../src/modules/dashboard/dto/admin-dashboard.dto.ts#L52), [AdminDashboardResponseDto](../../src/modules/dashboard/dto/admin-dashboard.dto.ts#L58), [GetCrmDashboardDto](../../src/modules/dashboard/dto/crm-dashboard.dto.ts#L5), [GetOverviewDashboardDto](../../src/modules/dashboard/dto/overview-dashboard.dto.ts#L13), [ValueIncreaseDto](../../src/modules/dashboard/dto/overview-dashboard.dto.ts#L42), [TodayAppointmentsSummaryDto](../../src/modules/dashboard/dto/overview-dashboard.dto.ts#L50), [PendingTasksSummaryDto](../../src/modules/dashboard/dto/overview-dashboard.dto.ts#L58), [OverviewSummaryDto](../../src/modules/dashboard/dto/overview-dashboard.dto.ts#L66), [CalledCandidatesChartItemDto](../../src/modules/dashboard/dto/overview-dashboard.dto.ts#L80), [DashboardTaskDto](../../src/modules/dashboard/dto/overview-dashboard.dto.ts#L88), [DashboardAppointmentDto](../../src/modules/dashboard/dto/overview-dashboard.dto.ts#L105), [DashboardNewCandidateDto](../../src/modules/dashboard/dto/overview-dashboard.dto.ts#L131), [OverviewDashboardResponseDto](../../src/modules/dashboard/dto/overview-dashboard.dto.ts#L151).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[CrmDashboardService](../../src/modules/dashboard/crm-dashboard.service.ts#L19): repositories/dependencies `dataSource: DataSource`. Có triển khai riêng; bản đồ phương thức dưới đây dùng để truy vết, nghiệp vụ xem BUSINESS_FLOWS.md.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `getDashboard` | [source](../../src/modules/dashboard/crm-dashboard.service.ts#L23) | local/helper/manager trong thân method |
| `metadata` | [source](../../src/modules/dashboard/crm-dashboard.service.ts#L176) | local/helper/manager trong thân method |

[DashboardService](../../src/modules/dashboard/dashboard.service.ts#L90): repositories/dependencies `dataSource: DataSource`. Có triển khai riêng; bản đồ phương thức dưới đây dùng để truy vết, nghiệp vụ xem BUSINESS_FLOWS.md.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `getOverview` | [source](../../src/modules/dashboard/dashboard.service.ts#L94) | local/helper/manager trong thân method |
| `ensureBranchAccess` | [source](../../src/modules/dashboard/dashboard.service.ts#L227) | local/helper/manager trong thân method |
| `parseCandidateMetadata` | [source](../../src/modules/dashboard/dashboard.service.ts#L257) | local/helper/manager trong thân method |
| `appointmentTypeLabel` | [source](../../src/modules/dashboard/dashboard.service.ts#L285) | local/helper/manager trong thân method |
| `appointmentStatusLabel` | [source](../../src/modules/dashboard/dashboard.service.ts#L296) | local/helper/manager trong thân method |
| `chartMonths` | [source](../../src/modules/dashboard/dashboard.service.ts#L308) | local/helper/manager trong thân method |
| `getAdminDashboard` | [source](../../src/modules/dashboard/dashboard.service.ts#L320) | local/helper/manager trong thân method |
| `getSummary` | [source](../../src/modules/dashboard/dashboard.service.ts#L433) | local/helper/manager trong thân method |
| `getRevenueSeries` | [source](../../src/modules/dashboard/dashboard.service.ts#L469) | local/helper/manager trong thân method |
| `getAdmissionFunnel` | [source](../../src/modules/dashboard/dashboard.service.ts#L490) | local/helper/manager trong thân method |
| `getLevelDistribution` | [source](../../src/modules/dashboard/dashboard.service.ts#L510) | local/helper/manager trong thân method |
| `getAgeDistribution` | [source](../../src/modules/dashboard/dashboard.service.ts#L523) | local/helper/manager trong thân method |
| `getBranchDistribution` | [source](../../src/modules/dashboard/dashboard.service.ts#L542) | local/helper/manager trong thân method |
| `getClassStatus` | [source](../../src/modules/dashboard/dashboard.service.ts#L554) | local/helper/manager trong thân method |
| `getWidgets` | [source](../../src/modules/dashboard/dashboard.service.ts#L574) | local/helper/manager trong thân method |
| `toPercentageDistribution` | [source](../../src/modules/dashboard/dashboard.service.ts#L593) | local/helper/manager trong thân method |
| `toBranchPercentageDistribution` | [source](../../src/modules/dashboard/dashboard.service.ts#L601) | local/helper/manager trong thân method |
| `number` | [source](../../src/modules/dashboard/dashboard.service.ts#L610) | local/helper/manager trong thân method |

## DebtScheduleModule

[DebtScheduleModule](../../src/modules/debt-schedule/debt-schedule.module.ts#L8) — Lịch công nợ.

- Imports: `[TypeOrmModule.forFeature([DebtScheduleEntity]), CrmModule]`.
- Providers: `[DebtScheduleService]`.
- Exports: `[DebtScheduleService]`.
- Controllers: [DebtScheduleController](../../src/modules/debt-schedule/debt-schedule.controller.ts#L33).
- Entities trong domain: [DebtScheduleEntity](../../src/modules/debt-schedule/debt-schedule.entity.ts#L6).
- DTO: [CreateDebtScheduleDto](../../src/modules/debt-schedule/dto/create-debt-schedule.dto.ts#L6), [UpdateDebtScheduleDto](../../src/modules/debt-schedule/dto/create-debt-schedule.dto.ts#L39), [DebtScheduleResponseDto](../../src/modules/debt-schedule/dto/debt-schedule.dto.ts#L6), [DebtScheduleListResponseDto](../../src/modules/debt-schedule/dto/debt-schedule.dto.ts#L27), [GetDebtScheduleDto](../../src/modules/debt-schedule/dto/get-debt-schedule.dto.ts#L7).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[DebtScheduleService](../../src/modules/debt-schedule/debt-schedule.service.ts#L13): repositories/dependencies `debtScheduleRepo: Repository<DebtScheduleEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/debt-schedule/debt-schedule.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/debt-schedule/debt-schedule.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/debt-schedule/debt-schedule.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/debt-schedule/debt-schedule.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/debt-schedule/debt-schedule.service.ts#L37) | crmService.remove |

## DepartmentModule

[DepartmentModule](../../src/modules/department/department.module.ts#L8) — Bộ phận.

- Imports: `[TypeOrmModule.forFeature([DepartmentEntity]), CrmModule]`.
- Providers: `[DepartmentService]`.
- Exports: `[DepartmentService]`.
- Controllers: [DepartmentController](../../src/modules/department/department.controller.ts#L33).
- Entities trong domain: [DepartmentEntity](../../src/modules/department/department.entity.ts#L4).
- DTO: [CreateDepartmentDto](../../src/modules/department/dto/create-department.dto.ts#L4), [UpdateDepartmentDto](../../src/modules/department/dto/create-department.dto.ts#L21), [DepartmentResponseDto](../../src/modules/department/dto/department.dto.ts#L5), [DepartmentListResponseDto](../../src/modules/department/dto/department.dto.ts#L16), [GetDepartmentDto](../../src/modules/department/dto/get-department.dto.ts#L5).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[DepartmentService](../../src/modules/department/department.service.ts#L13): repositories/dependencies `departmentRepo: Repository<DepartmentEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/department/department.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/department/department.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/department/department.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/department/department.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/department/department.service.ts#L37) | crmService.remove |

## DocumentModule

[DocumentModule](../../src/modules/document/document.module.ts#L8) — Tài liệu.

- Imports: `[TypeOrmModule.forFeature([DocumentEntity]), CrmModule]`.
- Providers: `[DocumentService]`.
- Exports: `[DocumentService]`.
- Controllers: [DocumentController](../../src/modules/document/document.controller.ts#L33).
- Entities trong domain: [DocumentEntity](../../src/modules/document/document.entity.ts#L6).
- DTO: [CreateDocumentDto](../../src/modules/document/dto/create-document.dto.ts#L4), [UpdateDocumentDto](../../src/modules/document/dto/create-document.dto.ts#L31), [DocumentResponseDto](../../src/modules/document/dto/document.dto.ts#L5), [DocumentListResponseDto](../../src/modules/document/dto/document.dto.ts#L23), [GetDocumentDto](../../src/modules/document/dto/get-document.dto.ts#L5).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[DocumentService](../../src/modules/document/document.service.ts#L13): repositories/dependencies `documentRepo: Repository<DocumentEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/document/document.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/document/document.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/document/document.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/document/document.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/document/document.service.ts#L37) | crmService.remove |

## EnrollmentModule

[EnrollmentModule](../../src/modules/enrollment/enrollment.module.ts#L8) — Ghi danh.

- Imports: `[TypeOrmModule.forFeature([EnrollmentEntity]), CrmModule]`.
- Providers: `[EnrollmentService]`.
- Exports: `[EnrollmentService]`.
- Controllers: [EnrollmentController](../../src/modules/enrollment/enrollment.controller.ts#L33).
- Entities trong domain: [EnrollmentEntity](../../src/modules/enrollment/enrollment.entity.ts#L6).
- DTO: [CreateEnrollmentDto](../../src/modules/enrollment/dto/create-enrollment.dto.ts#L5), [UpdateEnrollmentDto](../../src/modules/enrollment/dto/create-enrollment.dto.ts#L45), [EnrollmentResponseDto](../../src/modules/enrollment/dto/enrollment.dto.ts#L5), [EnrollmentListResponseDto](../../src/modules/enrollment/dto/enrollment.dto.ts#L35), [GetEnrollmentDto](../../src/modules/enrollment/dto/get-enrollment.dto.ts#L6).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[EnrollmentService](../../src/modules/enrollment/enrollment.service.ts#L13): repositories/dependencies `enrollmentRepo: Repository<EnrollmentEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/enrollment/enrollment.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/enrollment/enrollment.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/enrollment/enrollment.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/enrollment/enrollment.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/enrollment/enrollment.service.ts#L37) | crmService.remove |

## FileObjectModule

[FileObjectModule](../../src/modules/file-object/file-object.module.ts#L8) — Tệp tin.

- Imports: `[TypeOrmModule.forFeature([FileObjectEntity]), CrmModule]`.
- Providers: `[FileObjectService]`.
- Exports: `[FileObjectService]`.
- Controllers: [FileObjectController](../../src/modules/file-object/file-object.controller.ts#L33).
- Entities trong domain: [FileObjectEntity](../../src/modules/file-object/file-object.entity.ts#L5).
- DTO: [CreateFileObjectDto](../../src/modules/file-object/dto/create-file-object.dto.ts#L5), [UpdateFileObjectDto](../../src/modules/file-object/dto/create-file-object.dto.ts#L34), [FileObjectResponseDto](../../src/modules/file-object/dto/file-object.dto.ts#L5), [FileObjectListResponseDto](../../src/modules/file-object/dto/file-object.dto.ts#L22), [GetFileObjectDto](../../src/modules/file-object/dto/get-file-object.dto.ts#L6).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[FileObjectService](../../src/modules/file-object/file-object.service.ts#L13): repositories/dependencies `fileObjectRepo: Repository<FileObjectEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/file-object/file-object.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/file-object/file-object.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/file-object/file-object.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/file-object/file-object.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/file-object/file-object.service.ts#L37) | crmService.remove |

## FinanceTransactionModule

[FinanceTransactionModule](../../src/modules/finance-transaction/finance-transaction.module.ts#L8) — Khoản phải thu.

- Imports: `[TypeOrmModule.forFeature([FinanceTransactionEntity]), CrmModule]`.
- Providers: `[FinanceTransactionService]`.
- Exports: `[FinanceTransactionService]`.
- Controllers: [FinanceTransactionController](../../src/modules/finance-transaction/finance-transaction.controller.ts#L33).
- Entities trong domain: [FinanceTransactionEntity](../../src/modules/finance-transaction/finance-transaction.entity.ts#L9).
- DTO: [CreateFinanceTransactionDto](../../src/modules/finance-transaction/dto/create-finance-transaction.dto.ts#L6), [UpdateFinanceTransactionDto](../../src/modules/finance-transaction/dto/create-finance-transaction.dto.ts#L59), [FinanceTransactionResponseDto](../../src/modules/finance-transaction/dto/finance-transaction.dto.ts#L6), [FinanceTransactionListResponseDto](../../src/modules/finance-transaction/dto/finance-transaction.dto.ts#L63), [GetFinanceTransactionDto](../../src/modules/finance-transaction/dto/get-finance-transaction.dto.ts#L7).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[FinanceTransactionService](../../src/modules/finance-transaction/finance-transaction.service.ts#L13): repositories/dependencies `financeTransactionRepo: Repository<FinanceTransactionEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/finance-transaction/finance-transaction.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/finance-transaction/finance-transaction.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/finance-transaction/finance-transaction.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/finance-transaction/finance-transaction.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/finance-transaction/finance-transaction.service.ts#L37) | crmService.remove |

## HomeworkModule

[HomeworkModule](../../src/modules/homework/homework.module.ts#L8) — Bài tập.

- Imports: `[TypeOrmModule.forFeature([HomeworkEntity]), CrmModule]`.
- Providers: `[HomeworkService]`.
- Exports: `[HomeworkService]`.
- Controllers: [HomeworkController](../../src/modules/homework/homework.controller.ts#L33).
- Entities trong domain: [HomeworkEntity](../../src/modules/homework/homework.entity.ts#L7).
- DTO: [CreateHomeworkDto](../../src/modules/homework/dto/create-homework.dto.ts#L5), [UpdateHomeworkDto](../../src/modules/homework/dto/create-homework.dto.ts#L41), [GetHomeworkDto](../../src/modules/homework/dto/get-homework.dto.ts#L6), [HomeworkResponseDto](../../src/modules/homework/dto/homework.dto.ts#L6), [HomeworkListResponseDto](../../src/modules/homework/dto/homework.dto.ts#L30).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[HomeworkService](../../src/modules/homework/homework.service.ts#L13): repositories/dependencies `homeworkRepo: Repository<HomeworkEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/homework/homework.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/homework/homework.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/homework/homework.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/homework/homework.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/homework/homework.service.ts#L37) | crmService.remove |

## HomeworkSubmissionModule

[HomeworkSubmissionModule](../../src/modules/homework-submission/homework-submission.module.ts#L8) — Bài nộp.

- Imports: `[TypeOrmModule.forFeature([HomeworkSubmissionEntity]), CrmModule]`.
- Providers: `[HomeworkSubmissionService]`.
- Exports: `[HomeworkSubmissionService]`.
- Controllers: [HomeworkSubmissionController](../../src/modules/homework-submission/homework-submission.controller.ts#L33).
- Entities trong domain: [HomeworkSubmissionEntity](../../src/modules/homework-submission/homework-submission.entity.ts#L8).
- DTO: [CreateHomeworkSubmissionDto](../../src/modules/homework-submission/dto/create-homework-submission.dto.ts#L6), [UpdateHomeworkSubmissionDto](../../src/modules/homework-submission/dto/create-homework-submission.dto.ts#L56), [GetHomeworkSubmissionDto](../../src/modules/homework-submission/dto/get-homework-submission.dto.ts#L7), [HomeworkSubmissionResponseDto](../../src/modules/homework-submission/dto/homework-submission.dto.ts#L6), [HomeworkSubmissionListResponseDto](../../src/modules/homework-submission/dto/homework-submission.dto.ts#L36).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[HomeworkSubmissionService](../../src/modules/homework-submission/homework-submission.service.ts#L13): repositories/dependencies `homeworkSubmissionRepo: Repository<HomeworkSubmissionEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/homework-submission/homework-submission.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/homework-submission/homework-submission.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/homework-submission/homework-submission.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/homework-submission/homework-submission.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/homework-submission/homework-submission.service.ts#L37) | crmService.remove |

## LessonLibraryModule

[LessonLibraryModule](../../src/modules/lesson-library/lesson-library.module.ts#L5) — Thư viện bài giảng và asset.

- Imports: `[]`.
- Providers: `[LessonLibraryService, PortalService]`.
- Exports: `[]`.
- Controllers: [LessonLibraryController](../../src/modules/lesson-library/lesson-library.controller.ts#L28).
- Entities trong domain: [LibraryLessonEntity](../../src/modules/lesson-library/lesson-library.entity.ts#L11), [LibraryAssetEntity](../../src/modules/lesson-library/lesson-library.entity.ts#L28).
- DTO: [LibraryLessonDto](../../src/modules/lesson-library/lesson-library.dto.ts#L16), [LibraryLinkDto](../../src/modules/lesson-library/lesson-library.dto.ts#L34), [LibraryQueryDto](../../src/modules/lesson-library/lesson-library.dto.ts#L38).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[LessonLibraryService](../../src/modules/lesson-library/lesson-library.service.ts#L48): repositories/dependencies `db: DataSource`. Có triển khai riêng; bản đồ phương thức dưới đây dùng để truy vết, nghiệp vụ xem BUSINESS_FLOWS.md.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `branch` | [source](../../src/modules/lesson-library/lesson-library.service.ts#L54) | local/helper/manager trong thân method |
| `admin` | [source](../../src/modules/lesson-library/lesson-library.service.ts#L59) | local/helper/manager trong thân method |
| `directory` | [source](../../src/modules/lesson-library/lesson-library.service.ts#L64) | local/helper/manager trong thân method |
| `options` | [source](../../src/modules/lesson-library/lesson-library.service.ts#L69) | db.getRepository, portal.context |
| `list` | [source](../../src/modules/lesson-library/lesson-library.service.ts#L82) | portal.context |
| `get` | [source](../../src/modules/lesson-library/lesson-library.service.ts#L122) | db.getRepository, portal.context |
| `save` | [source](../../src/modules/lesson-library/lesson-library.service.ts#L141) | db.getRepository |
| `remove` | [source](../../src/modules/lesson-library/lesson-library.service.ts#L184) | local/helper/manager trong thân method |
| `link` | [source](../../src/modules/lesson-library/lesson-library.service.ts#L193) | db.getRepository |
| `upload` | [source](../../src/modules/lesson-library/lesson-library.service.ts#L218) | db.getRepository |
| `removeAsset` | [source](../../src/modules/lesson-library/lesson-library.service.ts#L265) | local/helper/manager trong thân method |
| `file` | [source](../../src/modules/lesson-library/lesson-library.service.ts#L274) | local/helper/manager trong thân method |

[PortalService](../../src/modules/portal/portal.service.ts#L45): repositories/dependencies `db: DataSource`. Có triển khai riêng; bản đồ phương thức dưới đây dùng để truy vết, nghiệp vụ xem BUSINESS_FLOWS.md.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `repo` | [source](../../src/modules/portal/portal.service.ts#L48) | db.getRepository |
| `context` | [source](../../src/modules/portal/portal.service.ts#L52) | local/helper/manager trong thân method |
| `scope` | [source](../../src/modules/portal/portal.service.ts#L87) | local/helper/manager trong thân method |
| `snapshot` | [source](../../src/modules/portal/portal.service.ts#L93) | local/helper/manager trong thân method |
| `publicRecord` | [source](../../src/modules/portal/portal.service.ts#L299) | local/helper/manager trong thân method |
| `saveRecord` | [source](../../src/modules/portal/portal.service.ts#L314) | db.transaction |
| `deleteRecord` | [source](../../src/modules/portal/portal.service.ts#L469) | db.transaction |
| `record` | [source](../../src/modules/portal/portal.service.ts#L499) | local/helper/manager trong thân method |
| `homework` | [source](../../src/modules/portal/portal.service.ts#L504) | local/helper/manager trong thân method |
| `submit` | [source](../../src/modules/portal/portal.service.ts#L522) | db.transaction |
| `grade` | [source](../../src/modules/portal/portal.service.ts#L577) | db.transaction |
| `saveScore` | [source](../../src/modules/portal/portal.service.ts#L612) | local/helper/manager trong thân method |
| `deleteHomework` | [source](../../src/modules/portal/portal.service.ts#L646) | db.transaction |
| `attendance` | [source](../../src/modules/portal/portal.service.ts#L664) | db.transaction |
| `startAttempt` | [source](../../src/modules/portal/portal.service.ts#L712) | db.transaction |
| `answers` | [source](../../src/modules/portal/portal.service.ts#L763) | db.transaction |
| `progress` | [source](../../src/modules/portal/portal.service.ts#L810) | db.transaction |
| `ownFiles` | [source](../../src/modules/portal/portal.service.ts#L840) | local/helper/manager trong thân method |
| `upload` | [source](../../src/modules/portal/portal.service.ts#L854) | local/helper/manager trong thân method |
| `file` | [source](../../src/modules/portal/portal.service.ts#L880) | local/helper/manager trong thân method |
| `readNotification` | [source](../../src/modules/portal/portal.service.ts#L945) | local/helper/manager trong thân method |

## LiveClassroomModule

[LiveClassroomModule](../../src/modules/live-classroom/live-classroom.module.ts#L14) — Lịch online, quyền participant, whiteboard.

- Imports: `[ RealtimeModule, LiveKitModule, TypeOrmModule.forFeature([ ScheduleEntity, UserAccountEntity, EnrollmentEntity, ClassStaffEntity, ClassroomParticipantPermissionEntity, ]), ]`.
- Providers: `[LiveClassroomService, LiveClassroomGateway]`.
- Exports: `[]`.
- Controllers: [LiveClassroomController](../../src/modules/live-classroom/live-classroom.controller.ts#L36).
- Entities trong domain: [ClassroomParticipantPermissionEntity](../../src/modules/live-classroom/classroom-participant-permission.entity.ts#L6).
- DTO: [ClassroomPermissionsDto](../../src/modules/live-classroom/dto/live-classroom-response.dto.ts#L3), [LiveClassroomJoinResponseDto](../../src/modules/live-classroom/dto/live-classroom-response.dto.ts#L11), [ClassroomParticipantDto](../../src/modules/live-classroom/dto/live-classroom-response.dto.ts#L25), [KickParticipantResponseDto](../../src/modules/live-classroom/dto/live-classroom-response.dto.ts#L34), [OnlineScheduleQueryDto](../../src/modules/live-classroom/dto/online-schedule-query.dto.ts#L4), [ScheduleConfirmationResponseDto](../../src/modules/live-classroom/dto/schedule-confirmation-response.dto.ts#L3), [TeacherOnlineScheduleDto](../../src/modules/live-classroom/dto/schedule-confirmation-response.dto.ts#L11), [UpdateClassroomPermissionDto](../../src/modules/live-classroom/dto/update-classroom-permission.dto.ts#L4).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[LiveClassroomService](../../src/modules/live-classroom/live-classroom.service.ts#L42): repositories/dependencies `scheduleRepo: Repository<ScheduleEntity>; userRepo: Repository<UserAccountEntity>; enrollmentRepo: Repository<EnrollmentEntity>; classStaffRepo: Repository<ClassStaffEntity>; permissionRepo: Repository<ClassroomParticipantPermissionEntity>`. Có triển khai riêng; bản đồ phương thức dưới đây dùng để truy vết, nghiệp vụ xem BUSINESS_FLOWS.md.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `join` | [source](../../src/modules/live-classroom/live-classroom.service.ts#L59) | liveKitService.createParticipantToken |
| `confirmSchedule` | [source](../../src/modules/live-classroom/live-classroom.service.ts#L100) | scheduleRepo.update |
| `listTeacherSchedules` | [source](../../src/modules/live-classroom/live-classroom.service.ts#L136) | liveKitSessionStore.findActiveScheduleIds |
| `listStudentSchedules` | [source](../../src/modules/live-classroom/live-classroom.service.ts#L179) | liveKitSessionStore.findActiveScheduleIds |
| `listParticipants` | [source](../../src/modules/live-classroom/live-classroom.service.ts#L237) | enrollmentRepo.find, userRepo.find, permissionRepo.find, liveKitService.findRoom, liveKitService.listParticipants |
| `kickParticipant` | [source](../../src/modules/live-classroom/live-classroom.service.ts#L292) | userRepo.findOneBy, enrollmentRepo.existsBy, liveKitService.removeParticipant |
| `updateStudentPermissions` | [source](../../src/modules/live-classroom/live-classroom.service.ts#L323) | enrollmentRepo.existsBy, userRepo.findOneBy, permissionRepo.findOneBy, permissionRepo.create, permissionRepo.save |
| `authorizeSchedule` | [source](../../src/modules/live-classroom/live-classroom.service.ts#L364) | scheduleRepo.findOne, enrollmentRepo.existsBy, classStaffRepo.existsBy |
| `authorizeRealtime` | [source](../../src/modules/live-classroom/live-classroom.service.ts#L396) | local/helper/manager trong thân method |
| `getPermissions` | [source](../../src/modules/live-classroom/live-classroom.service.ts#L402) | permissionRepo.findOneBy |
| `roomName` | [source](../../src/modules/live-classroom/live-classroom.service.ts#L411) | local/helper/manager trong thân method |
| `socketRoom` | [source](../../src/modules/live-classroom/live-classroom.service.ts#L415) | local/helper/manager trong thân method |
| `resolveActor` | [source](../../src/modules/live-classroom/live-classroom.service.ts#L419) | userRepo.findOne |
| `assertJoinWindow` | [source](../../src/modules/live-classroom/live-classroom.service.ts#L457) | local/helper/manager trong thân method |
| `assertTeacherConfirmed` | [source](../../src/modules/live-classroom/live-classroom.service.ts#L464) | local/helper/manager trong thân method |
| `ensureTeacherConfirmed` | [source](../../src/modules/live-classroom/live-classroom.service.ts#L470) | scheduleRepo.update |
| `joinAvailability` | [source](../../src/modules/live-classroom/live-classroom.service.ts#L491) | local/helper/manager trong thân method |
| `publishSources` | [source](../../src/modules/live-classroom/live-classroom.service.ts#L533) | local/helper/manager trong thân method |
| `scheduleRange` | [source](../../src/modules/live-classroom/live-classroom.service.ts#L543) | local/helper/manager trong thân method |
| `ensureLiveKitRoom` | [source](../../src/modules/live-classroom/live-classroom.service.ts#L555) | liveKitService.findRoom, liveKitService.ensureRoom, liveKitSessionStore.markRoomActive, scheduleRepo.update |
| `assertLiveKitRoomExists` | [source](../../src/modules/live-classroom/live-classroom.service.ts#L592) | liveKitService.findRoom |
| `updateConnectedParticipant` | [source](../../src/modules/live-classroom/live-classroom.service.ts#L599) | liveKitService.updateParticipantIfConnected |
| `toPermissions` | [source](../../src/modules/live-classroom/live-classroom.service.ts#L616) | local/helper/manager trong thân method |
| `identity` | [source](../../src/modules/live-classroom/live-classroom.service.ts#L626) | local/helper/manager trong thân method |
| `numberEnv` | [source](../../src/modules/live-classroom/live-classroom.service.ts#L630) | local/helper/manager trong thân method |

## LiveKitModule

[LiveKitModule](../../src/modules/livekit/livekit.module.ts#L19) — Media room, webhook và lịch sử phiên.

- Imports: `[ TypeOrmModule.forFeature([ LiveKitSessionEntity, LiveKitParticipantSessionEntity, LiveKitRecordingEntity, UserAccountEntity, ]), ]`.
- Providers: `[ LiveKitService, LiveKitSessionStoreService, LiveKitWebhookService, ]`.
- Exports: `[LiveKitService, LiveKitSessionStoreService]`.
- Controllers: [LiveKitController](../../src/modules/livekit/livekit.controller.ts#L16).
- Entities trong domain: [LiveKitParticipantSessionEntity](../../src/modules/livekit/livekit-participant-session.entity.ts#L6), [LiveKitRecordingEntity](../../src/modules/livekit/livekit-recording.entity.ts#L7), [LiveKitSessionEntity](../../src/modules/livekit/livekit-session.entity.ts#L6).
- DTO: Không có DTO class cục bộ; dùng type/DTO từ module khác khi có.
- Module import trực tiếp: `LiveClassroomModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Có raw webhook middleware.

[LiveKitSessionStoreService](../../src/modules/livekit/livekit-session-store.service.ts#L15): repositories/dependencies `sessionRepo: Repository<LiveKitSessionEntity>`. Có triển khai riêng; bản đồ phương thức dưới đây dùng để truy vết, nghiệp vụ xem BUSINESS_FLOWS.md.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `markRoomActive` | [source](../../src/modules/livekit/livekit-session-store.service.ts#L22) | sessionRepo.findOneBy, sessionRepo.create, sessionRepo.save |
| `markRoomEnded` | [source](../../src/modules/livekit/livekit-session-store.service.ts#L49) | sessionRepo.update |
| `findActiveScheduleIds` | [source](../../src/modules/livekit/livekit-session-store.service.ts#L62) | sessionRepo.find |
| `applyActiveState` | [source](../../src/modules/livekit/livekit-session-store.service.ts#L74) | local/helper/manager trong thân method |

[LiveKitWebhookService](../../src/modules/livekit/livekit-webhook.service.ts#L17): repositories/dependencies `sessionRepo: Repository<LiveKitSessionEntity>; participantRepo: Repository<LiveKitParticipantSessionEntity>; recordingRepo: Repository<LiveKitRecordingEntity>; userRepo: Repository<UserAccountEntity>`. Có triển khai riêng; bản đồ phương thức dưới đây dùng để truy vết, nghiệp vụ xem BUSINESS_FLOWS.md.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `handle` | [source](../../src/modules/livekit/livekit-webhook.service.ts#L32) | sessionStore.markRoomEnded, sessionRepo.findOneBy, realtime.publishClassroom |
| `roomStarted` | [source](../../src/modules/livekit/livekit-webhook.service.ts#L73) | sessionStore.markRoomActive |
| `participantJoined` | [source](../../src/modules/livekit/livekit-webhook.service.ts#L86) | sessionRepo.findOneBy, participantRepo.existsBy, userRepo.existsBy, participantRepo.save, participantRepo.create |
| `participantLeft` | [source](../../src/modules/livekit/livekit-webhook.service.ts#L136) | sessionRepo.findOneBy, participantRepo.findOneBy, participantRepo.findOne, participantRepo.save |
| `recordEgress` | [source](../../src/modules/livekit/livekit-webhook.service.ts#L167) | sessionRepo.findOneBy, recordingRepo.findOneBy, recordingRepo.create, recordingRepo.save |
| `recordingStatus` | [source](../../src/modules/livekit/livekit-webhook.service.ts#L194) | local/helper/manager trong thân method |
| `scheduleId` | [source](../../src/modules/livekit/livekit-webhook.service.ts#L214) | local/helper/manager trong thân method |
| `userId` | [source](../../src/modules/livekit/livekit-webhook.service.ts#L226) | local/helper/manager trong thân method |
| `isUuid` | [source](../../src/modules/livekit/livekit-webhook.service.ts#L232) | local/helper/manager trong thân method |
| `eventDate` | [source](../../src/modules/livekit/livekit-webhook.service.ts#L238) | local/helper/manager trong thân method |
| `optionalTimestampDate` | [source](../../src/modules/livekit/livekit-webhook.service.ts#L242) | local/helper/manager trong thân method |
| `timestampDate` | [source](../../src/modules/livekit/livekit-webhook.service.ts#L246) | local/helper/manager trong thân method |

[LiveKitService](../../src/modules/livekit/livekit.service.ts#L28): repositories/dependencies `không có constructor`. Có triển khai riêng; bản đồ phương thức dưới đây dùng để truy vết, nghiệp vụ xem BUSINESS_FLOWS.md.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `getPublicUrl` | [source](../../src/modules/livekit/livekit.service.ts#L32) | local/helper/manager trong thân method |
| `getTokenTtlSeconds` | [source](../../src/modules/livekit/livekit.service.ts#L36) | local/helper/manager trong thân method |
| `createParticipantToken` | [source](../../src/modules/livekit/livekit.service.ts#L40) | local/helper/manager trong thân method |
| `receiveWebhook` | [source](../../src/modules/livekit/livekit.service.ts#L63) | local/helper/manager trong thân method |
| `listRooms` | [source](../../src/modules/livekit/livekit.service.ts#L76) | local/helper/manager trong thân method |
| `findRoom` | [source](../../src/modules/livekit/livekit.service.ts#L84) | local/helper/manager trong thân method |
| `ensureRoom` | [source](../../src/modules/livekit/livekit.service.ts#L89) | logger.error |
| `deleteRoom` | [source](../../src/modules/livekit/livekit.service.ts#L106) | local/helper/manager trong thân method |
| `listParticipants` | [source](../../src/modules/livekit/livekit.service.ts#L114) | local/helper/manager trong thân method |
| `removeParticipant` | [source](../../src/modules/livekit/livekit.service.ts#L122) | local/helper/manager trong thân method |
| `updateParticipantIfConnected` | [source](../../src/modules/livekit/livekit.service.ts#L136) | logger.debug |
| `getRoomClient` | [source](../../src/modules/livekit/livekit.service.ts#L160) | local/helper/manager trong thân method |
| `createRoomClient` | [source](../../src/modules/livekit/livekit.service.ts#L164) | local/helper/manager trong thân method |
| `getCredentials` | [source](../../src/modules/livekit/livekit.service.ts#L172) | local/helper/manager trong thân method |
| `getCredentials` | [source](../../src/modules/livekit/livekit.service.ts#L173) | local/helper/manager trong thân method |
| `getCredentials` | [source](../../src/modules/livekit/livekit.service.ts#L174) | local/helper/manager trong thân method |
| `numberEnv` | [source](../../src/modules/livekit/livekit.service.ts#L188) | local/helper/manager trong thân method |
| `throwConnectionError` | [source](../../src/modules/livekit/livekit.service.ts#L193) | logger.error |

## ManualDiscountModule

[ManualDiscountModule](../../src/modules/manual-discount/manual-discount.module.ts#L8) — Giảm giá thủ công.

- Imports: `[TypeOrmModule.forFeature([ManualDiscountEntity]), CrmModule]`.
- Providers: `[ManualDiscountService]`.
- Exports: `[ManualDiscountService]`.
- Controllers: [ManualDiscountController](../../src/modules/manual-discount/manual-discount.controller.ts#L33).
- Entities trong domain: [ManualDiscountEntity](../../src/modules/manual-discount/manual-discount.entity.ts#L6).
- DTO: [CreateManualDiscountDto](../../src/modules/manual-discount/dto/create-manual-discount.dto.ts#L5), [UpdateManualDiscountDto](../../src/modules/manual-discount/dto/create-manual-discount.dto.ts#L29), [GetManualDiscountDto](../../src/modules/manual-discount/dto/get-manual-discount.dto.ts#L6), [ManualDiscountResponseDto](../../src/modules/manual-discount/dto/manual-discount.dto.ts#L5), [ManualDiscountListResponseDto](../../src/modules/manual-discount/dto/manual-discount.dto.ts#L19).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[ManualDiscountService](../../src/modules/manual-discount/manual-discount.service.ts#L13): repositories/dependencies `manualDiscountRepo: Repository<ManualDiscountEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/manual-discount/manual-discount.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/manual-discount/manual-discount.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/manual-discount/manual-discount.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/manual-discount/manual-discount.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/manual-discount/manual-discount.service.ts#L37) | crmService.remove |

## MessageChannelModule

[MessageChannelModule](../../src/modules/message-channel/message-channel.module.ts#L8) — Kênh gửi tin.

- Imports: `[TypeOrmModule.forFeature([MessageChannelEntity]), CrmModule]`.
- Providers: `[MessageChannelService]`.
- Exports: `[MessageChannelService]`.
- Controllers: [MessageChannelController](../../src/modules/message-channel/message-channel.controller.ts#L33).
- Entities trong domain: [MessageChannelEntity](../../src/modules/message-channel/message-channel.entity.ts#L5).
- DTO: [CreateMessageChannelDto](../../src/modules/message-channel/dto/create-message-channel.dto.ts#L4), [UpdateMessageChannelDto](../../src/modules/message-channel/dto/create-message-channel.dto.ts#L21), [GetMessageChannelDto](../../src/modules/message-channel/dto/get-message-channel.dto.ts#L5), [MessageChannelResponseDto](../../src/modules/message-channel/dto/message-channel.dto.ts#L5), [MessageChannelListResponseDto](../../src/modules/message-channel/dto/message-channel.dto.ts#L16).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[MessageChannelService](../../src/modules/message-channel/message-channel.service.ts#L13): repositories/dependencies `messageChannelRepo: Repository<MessageChannelEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/message-channel/message-channel.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/message-channel/message-channel.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/message-channel/message-channel.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/message-channel/message-channel.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/message-channel/message-channel.service.ts#L37) | crmService.remove |

Giới hạn PARTIAL: CRUD lưu kênh; chưa có adapter email/SMS.

## MessageJobModule

[MessageJobModule](../../src/modules/message-job/message-job.module.ts#L8) — Tác vụ gửi tin.

- Imports: `[TypeOrmModule.forFeature([MessageJobEntity]), CrmModule]`.
- Providers: `[MessageJobService]`.
- Exports: `[MessageJobService]`.
- Controllers: [MessageJobController](../../src/modules/message-job/message-job.controller.ts#L33).
- Entities trong domain: [MessageJobEntity](../../src/modules/message-job/message-job.entity.ts#L6).
- DTO: [CreateMessageJobDto](../../src/modules/message-job/dto/create-message-job.dto.ts#L6), [UpdateMessageJobDto](../../src/modules/message-job/dto/create-message-job.dto.ts#L39), [GetMessageJobDto](../../src/modules/message-job/dto/get-message-job.dto.ts#L7), [MessageJobResponseDto](../../src/modules/message-job/dto/message-job.dto.ts#L6), [MessageJobListResponseDto](../../src/modules/message-job/dto/message-job.dto.ts#L27).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[MessageJobService](../../src/modules/message-job/message-job.service.ts#L13): repositories/dependencies `messageJobRepo: Repository<MessageJobEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/message-job/message-job.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/message-job/message-job.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/message-job/message-job.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/message-job/message-job.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/message-job/message-job.service.ts#L37) | crmService.remove |

Giới hạn PARTIAL: CRUD lưu job/status; không tìm thấy worker thực hiện gửi tin.

## MessageRecipientModule

[MessageRecipientModule](../../src/modules/message-recipient/message-recipient.module.ts#L8) — Người nhận tin.

- Imports: `[TypeOrmModule.forFeature([MessageRecipientEntity]), CrmModule]`.
- Providers: `[MessageRecipientService]`.
- Exports: `[MessageRecipientService]`.
- Controllers: [MessageRecipientController](../../src/modules/message-recipient/message-recipient.controller.ts#L33).
- Entities trong domain: [MessageRecipientEntity](../../src/modules/message-recipient/message-recipient.entity.ts#L6).
- DTO: [CreateMessageRecipientDto](../../src/modules/message-recipient/dto/create-message-recipient.dto.ts#L5), [UpdateMessageRecipientDto](../../src/modules/message-recipient/dto/create-message-recipient.dto.ts#L41), [GetMessageRecipientDto](../../src/modules/message-recipient/dto/get-message-recipient.dto.ts#L6), [MessageRecipientResponseDto](../../src/modules/message-recipient/dto/message-recipient.dto.ts#L6), [MessageRecipientListResponseDto](../../src/modules/message-recipient/dto/message-recipient.dto.ts#L30).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[MessageRecipientService](../../src/modules/message-recipient/message-recipient.service.ts#L13): repositories/dependencies `messageRecipientRepo: Repository<MessageRecipientEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/message-recipient/message-recipient.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/message-recipient/message-recipient.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/message-recipient/message-recipient.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/message-recipient/message-recipient.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/message-recipient/message-recipient.service.ts#L37) | crmService.remove |

Giới hạn PARTIAL: CRUD lưu delivery status; chưa có delivery pipeline.

## NotificationModule

[NotificationModule](../../src/modules/notification/notification.module.ts#L8) — Thông báo.

- Imports: `[TypeOrmModule.forFeature([NotificationEntity]), CrmModule]`.
- Providers: `[NotificationService]`.
- Exports: `[NotificationService]`.
- Controllers: [NotificationController](../../src/modules/notification/notification.controller.ts#L33).
- Entities trong domain: [NotificationEntity](../../src/modules/notification/notification.entity.ts#L5).
- DTO: [CreateNotificationDto](../../src/modules/notification/dto/create-notification.dto.ts#L4), [UpdateNotificationDto](../../src/modules/notification/dto/create-notification.dto.ts#L36), [GetNotificationDto](../../src/modules/notification/dto/get-notification.dto.ts#L5), [NotificationResponseDto](../../src/modules/notification/dto/notification.dto.ts#L5), [NotificationListResponseDto](../../src/modules/notification/dto/notification.dto.ts#L25).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[NotificationService](../../src/modules/notification/notification.service.ts#L13): repositories/dependencies `notificationRepo: Repository<NotificationEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/notification/notification.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/notification/notification.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/notification/notification.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/notification/notification.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/notification/notification.service.ts#L37) | crmService.remove |

## PaymentModule

[PaymentModule](../../src/modules/payment/payment.module.ts#L8) — Thanh toán.

- Imports: `[TypeOrmModule.forFeature([PaymentEntity]), CrmModule]`.
- Providers: `[PaymentService]`.
- Exports: `[PaymentService]`.
- Controllers: [PaymentController](../../src/modules/payment/payment.controller.ts#L27).
- Entities trong domain: [PaymentEntity](../../src/modules/payment/payment.entity.ts#L7).
- DTO: [CreatePaymentDto](../../src/modules/payment/dto/create-payment.dto.ts#L6), [UpdatePaymentDto](../../src/modules/payment/dto/create-payment.dto.ts#L59), [GetPaymentDto](../../src/modules/payment/dto/get-payment.dto.ts#L7), [PaymentResponseDto](../../src/modules/payment/dto/payment.dto.ts#L6), [PaymentListResponseDto](../../src/modules/payment/dto/payment.dto.ts#L40).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[PaymentService](../../src/modules/payment/payment.service.ts#L10): repositories/dependencies `paymentRepo: Repository<PaymentEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/payment/payment.service.ts#L18) | crmService.create |
| `findAll` | [source](../../src/modules/payment/payment.service.ts#L22) | crmService.findAll |
| `findOne` | [source](../../src/modules/payment/payment.service.ts#L26) | crmService.findOne |
| `update` | [source](../../src/modules/payment/payment.service.ts#L30) | crmService.update |
| `remove` | [source](../../src/modules/payment/payment.service.ts#L34) | crmService.remove |

## PermissionModule

[PermissionModule](../../src/modules/permission/permission.module.ts#L8) — Quyền.

- Imports: `[TypeOrmModule.forFeature([PermissionEntity]), CrmModule]`.
- Providers: `[PermissionService]`.
- Exports: `[PermissionService]`.
- Controllers: [PermissionController](../../src/modules/permission/permission.controller.ts#L33).
- Entities trong domain: [PermissionEntity](../../src/modules/permission/permission.entity.ts#L4).
- DTO: [CreatePermissionDto](../../src/modules/permission/dto/create-permission.dto.ts#L4), [UpdatePermissionDto](../../src/modules/permission/dto/create-permission.dto.ts#L16), [GetPermissionDto](../../src/modules/permission/dto/get-permission.dto.ts#L5), [PermissionResponseDto](../../src/modules/permission/dto/permission.dto.ts#L5), [PermissionListResponseDto](../../src/modules/permission/dto/permission.dto.ts#L13).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[PermissionService](../../src/modules/permission/permission.service.ts#L13): repositories/dependencies `permissionRepo: Repository<PermissionEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/permission/permission.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/permission/permission.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/permission/permission.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/permission/permission.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/permission/permission.service.ts#L37) | crmService.remove |

## PortalModule

[PortalModule](../../src/modules/portal/portal.module.ts#L14) — Cổng Teacher/Student, giáo án, quiz, E-learning.

- Imports: `[RealtimeModule]`.
- Providers: `[ PortalService, LessonPlanService, ElearningService, LessonProgressService, LessonProgressGateway, ]`.
- Exports: `[]`.
- Controllers: [ElearningController](../../src/modules/portal/elearning.controller.ts#L15), [LessonPlanController](../../src/modules/portal/lesson-plan.controller.ts#L18), [ClassLessonPlanController](../../src/modules/portal/lesson-plan.controller.ts#L59), [PortalController](../../src/modules/portal/portal.controller.ts#L31).
- Entities trong domain: [PortalRecordEntity](../../src/modules/portal/portal-record.entity.ts#L6).
- DTO: [LessonPlanPairDto](../../src/modules/portal/lesson-plan.dto.ts#L17), [ActivityLayoutDto](../../src/modules/portal/lesson-plan.dto.ts#L21), [LessonPlanBlockDto](../../src/modules/portal/lesson-plan.dto.ts#L27), [LessonPlanAppearanceDto](../../src/modules/portal/lesson-plan.dto.ts#L71), [ElearningPageDto](../../src/modules/portal/lesson-plan.dto.ts#L84), [ElearningPublishDto](../../src/modules/portal/lesson-plan.dto.ts#L88), [ElearningVisitDto](../../src/modules/portal/lesson-plan.dto.ts#L91), [LessonAnswerDto](../../src/modules/portal/lesson-plan.dto.ts#L95), [LessonPlanDto](../../src/modules/portal/lesson-plan.dto.ts#L105), [PortalRecordDto](../../src/modules/portal/portal.dto.ts#L15), [PortalHomeworkDto](../../src/modules/portal/portal.dto.ts#L31), [PortalSubmissionDto](../../src/modules/portal/portal.dto.ts#L37), [PortalGradeDto](../../src/modules/portal/portal.dto.ts#L41), [PortalAttendanceDto](../../src/modules/portal/portal.dto.ts#L46), [PortalAnswersDto](../../src/modules/portal/portal.dto.ts#L50), [PortalProgressDto](../../src/modules/portal/portal.dto.ts#L53).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[ElearningService](../../src/modules/portal/elearning.service.ts#L14): repositories/dependencies `db: DataSource`. Có triển khai riêng; bản đồ phương thức dưới đây dùng để truy vết, nghiệp vụ xem BUSINESS_FLOWS.md.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `publish` | [source](../../src/modules/portal/elearning.service.ts#L20) | portal.context, db.transaction |
| `withdraw` | [source](../../src/modules/portal/elearning.service.ts#L99) | portal.context, db.transaction |
| `list` | [source](../../src/modules/portal/elearning.service.ts#L119) | portal.context, db.getRepository |
| `get` | [source](../../src/modules/portal/elearning.service.ts#L158) | portal.context |
| `read` | [source](../../src/modules/portal/elearning.service.ts#L173) | db.getRepository |
| `visit` | [source](../../src/modules/portal/elearning.service.ts#L190) | portal.context, db.transaction |

[LessonPlanService](../../src/modules/portal/lesson-plan.service.ts#L29): repositories/dependencies `db: DataSource`. Có triển khai riêng; bản đồ phương thức dưới đây dùng để truy vết, nghiệp vụ xem BUSINESS_FLOWS.md.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `context` | [source](../../src/modules/portal/lesson-plan.service.ts#L35) | portal.context |
| `sharedPlans` | [source](../../src/modules/portal/lesson-plan.service.ts#L43) | local/helper/manager trong thân method |
| `classList` | [source](../../src/modules/portal/lesson-plan.service.ts#L57) | portal.context |
| `classGet` | [source](../../src/modules/portal/lesson-plan.service.ts#L77) | portal.context |
| `list` | [source](../../src/modules/portal/lesson-plan.service.ts#L105) | db.getRepository |
| `get` | [source](../../src/modules/portal/lesson-plan.service.ts#L132) | local/helper/manager trong thân method |
| `save` | [source](../../src/modules/portal/lesson-plan.service.ts#L154) | portal.ownFiles, portal.file, db.transaction |
| `remove` | [source](../../src/modules/portal/lesson-plan.service.ts#L402) | db.transaction |

[LessonProgressService](../../src/modules/portal/lesson-progress.service.ts#L19): repositories/dependencies `db: DataSource`. Có triển khai riêng; bản đồ phương thức dưới đây dùng để truy vết, nghiệp vụ xem BUSINESS_FLOWS.md.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `answer` | [source](../../src/modules/portal/lesson-progress.service.ts#L26) | portal.context, db.transaction |
| `report` | [source](../../src/modules/portal/lesson-progress.service.ts#L86) | portal.context, db.getRepository |

[PortalService](../../src/modules/portal/portal.service.ts#L45): repositories/dependencies `db: DataSource`. Có triển khai riêng; bản đồ phương thức dưới đây dùng để truy vết, nghiệp vụ xem BUSINESS_FLOWS.md.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `repo` | [source](../../src/modules/portal/portal.service.ts#L48) | db.getRepository |
| `context` | [source](../../src/modules/portal/portal.service.ts#L52) | local/helper/manager trong thân method |
| `scope` | [source](../../src/modules/portal/portal.service.ts#L87) | local/helper/manager trong thân method |
| `snapshot` | [source](../../src/modules/portal/portal.service.ts#L93) | local/helper/manager trong thân method |
| `publicRecord` | [source](../../src/modules/portal/portal.service.ts#L299) | local/helper/manager trong thân method |
| `saveRecord` | [source](../../src/modules/portal/portal.service.ts#L314) | db.transaction |
| `deleteRecord` | [source](../../src/modules/portal/portal.service.ts#L469) | db.transaction |
| `record` | [source](../../src/modules/portal/portal.service.ts#L499) | local/helper/manager trong thân method |
| `homework` | [source](../../src/modules/portal/portal.service.ts#L504) | local/helper/manager trong thân method |
| `submit` | [source](../../src/modules/portal/portal.service.ts#L522) | db.transaction |
| `grade` | [source](../../src/modules/portal/portal.service.ts#L577) | db.transaction |
| `saveScore` | [source](../../src/modules/portal/portal.service.ts#L612) | local/helper/manager trong thân method |
| `deleteHomework` | [source](../../src/modules/portal/portal.service.ts#L646) | db.transaction |
| `attendance` | [source](../../src/modules/portal/portal.service.ts#L664) | db.transaction |
| `startAttempt` | [source](../../src/modules/portal/portal.service.ts#L712) | db.transaction |
| `answers` | [source](../../src/modules/portal/portal.service.ts#L763) | db.transaction |
| `progress` | [source](../../src/modules/portal/portal.service.ts#L810) | db.transaction |
| `ownFiles` | [source](../../src/modules/portal/portal.service.ts#L840) | local/helper/manager trong thân method |
| `upload` | [source](../../src/modules/portal/portal.service.ts#L854) | local/helper/manager trong thân method |
| `file` | [source](../../src/modules/portal/portal.service.ts#L880) | local/helper/manager trong thân method |
| `readNotification` | [source](../../src/modules/portal/portal.service.ts#L945) | local/helper/manager trong thân method |

## PositionModule

[PositionModule](../../src/modules/position/position.module.ts#L8) — Chức vụ.

- Imports: `[TypeOrmModule.forFeature([PositionEntity]), CrmModule]`.
- Providers: `[PositionService]`.
- Exports: `[PositionService]`.
- Controllers: [PositionController](../../src/modules/position/position.controller.ts#L33).
- Entities trong domain: [PositionEntity](../../src/modules/position/position.entity.ts#L4).
- DTO: [CreatePositionDto](../../src/modules/position/dto/create-position.dto.ts#L4), [UpdatePositionDto](../../src/modules/position/dto/create-position.dto.ts#L21), [GetPositionDto](../../src/modules/position/dto/get-position.dto.ts#L5), [PositionResponseDto](../../src/modules/position/dto/position.dto.ts#L5), [PositionListResponseDto](../../src/modules/position/dto/position.dto.ts#L16).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[PositionService](../../src/modules/position/position.service.ts#L13): repositories/dependencies `positionRepo: Repository<PositionEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/position/position.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/position/position.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/position/position.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/position/position.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/position/position.service.ts#L37) | crmService.remove |

## PotentialCandidateModule

[PotentialCandidateModule](../../src/modules/potential-candidate/potential-candidate.module.ts#L5) — Ứng viên từ hồ sơ student.

- Imports: `[]`.
- Providers: `[PotentialCandidateService]`.
- Exports: `[]`.
- Controllers: [PotentialCandidateController](../../src/modules/potential-candidate/potential-candidate.controller.ts#L34).
- Entities trong domain: Không sở hữu entity riêng; xem repositories dưới đây.
- DTO: [CreatePotentialCandidateDto](../../src/modules/potential-candidate/dto/create-potential-candidate.dto.ts#L7), [GetPotentialCandidateOptionsDto](../../src/modules/potential-candidate/dto/get-potential-candidate-options.dto.ts#L5), [GetPotentialCandidateDto](../../src/modules/potential-candidate/dto/get-potential-candidate.dto.ts#L17), [PotentialCandidateSummaryResponseDto](../../src/modules/potential-candidate/dto/potential-candidate-summary.dto.ts#L3), [PotentialCandidateResponseDto](../../src/modules/potential-candidate/dto/potential-candidate.dto.ts#L6), [PotentialCandidateListResponseDto](../../src/modules/potential-candidate/dto/potential-candidate.dto.ts#L11), [PotentialCandidateOptionDto](../../src/modules/potential-candidate/dto/potential-candidate.dto.ts#L16), [UpdatePotentialCandidateDto](../../src/modules/potential-candidate/dto/update-potential-candidate.dto.ts#L4).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[PotentialCandidateService](../../src/modules/potential-candidate/potential-candidate.service.ts#L45): repositories/dependencies `dataSource: DataSource`. Có triển khai riêng; bản đồ phương thức dưới đây dùng để truy vết, nghiệp vụ xem BUSINESS_FLOWS.md.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `getSummary` | [source](../../src/modules/potential-candidate/potential-candidate.service.ts#L49) | local/helper/manager trong thân method |
| `getOptions` | [source](../../src/modules/potential-candidate/potential-candidate.service.ts#L95) | local/helper/manager trong thân method |
| `findAll` | [source](../../src/modules/potential-candidate/potential-candidate.service.ts#L167) | local/helper/manager trong thân method |
| `create` | [source](../../src/modules/potential-candidate/potential-candidate.service.ts#L206) | dataSource.transaction |
| `update` | [source](../../src/modules/potential-candidate/potential-candidate.service.ts#L275) | dataSource.transaction |
| `remove` | [source](../../src/modules/potential-candidate/potential-candidate.service.ts#L356) | dataSource.transaction |
| `getCreatorBranchId` | [source](../../src/modules/potential-candidate/potential-candidate.service.ts#L382) | local/helper/manager trong thân method |
| `generateStudentCode` | [source](../../src/modules/potential-candidate/potential-candidate.service.ts#L398) | local/helper/manager trong thân method |
| `resolveBirthDate` | [source](../../src/modules/potential-candidate/potential-candidate.service.ts#L410) | local/helper/manager trong thân method |
| `resolveGuardians` | [source](../../src/modules/potential-candidate/potential-candidate.service.ts#L432) | local/helper/manager trong thân method |
| `hasGuardianChanges` | [source](../../src/modules/potential-candidate/potential-candidate.service.ts#L481) | local/helper/manager trong thân method |
| `mergeGuardianData` | [source](../../src/modules/potential-candidate/potential-candidate.service.ts#L493) | local/helper/manager trong thân method |
| `throwCandidateNotFound` | [source](../../src/modules/potential-candidate/potential-candidate.service.ts#L522) | local/helper/manager trong thân method |
| `primaryGuardian` | [source](../../src/modules/potential-candidate/potential-candidate.service.ts#L526) | local/helper/manager trong thân method |
| `optional` | [source](../../src/modules/potential-candidate/potential-candidate.service.ts#L533) | local/helper/manager trong thân method |
| `parseCandidateNote` | [source](../../src/modules/potential-candidate/potential-candidate.service.ts#L538) | local/helper/manager trong thân method |
| `isUniqueConflict` | [source](../../src/modules/potential-candidate/potential-candidate.service.ts#L561) | local/helper/manager trong thân method |

## PromotionModule

[PromotionModule](../../src/modules/promotion/promotion.module.ts#L8) — Khuyến mãi.

- Imports: `[TypeOrmModule.forFeature([PromotionEntity]), CrmModule]`.
- Providers: `[PromotionService]`.
- Exports: `[PromotionService]`.
- Controllers: [PromotionController](../../src/modules/promotion/promotion.controller.ts#L33).
- Entities trong domain: [PromotionEntity](../../src/modules/promotion/promotion.entity.ts#L4).
- DTO: [CreatePromotionDto](../../src/modules/promotion/dto/create-promotion.dto.ts#L5), [UpdatePromotionDto](../../src/modules/promotion/dto/create-promotion.dto.ts#L49), [GetPromotionDto](../../src/modules/promotion/dto/get-promotion.dto.ts#L6), [PromotionResponseDto](../../src/modules/promotion/dto/promotion.dto.ts#L5), [PromotionListResponseDto](../../src/modules/promotion/dto/promotion.dto.ts#L32).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[PromotionService](../../src/modules/promotion/promotion.service.ts#L13): repositories/dependencies `promotionRepo: Repository<PromotionEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/promotion/promotion.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/promotion/promotion.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/promotion/promotion.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/promotion/promotion.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/promotion/promotion.service.ts#L37) | crmService.remove |

## QrPaymentModule

[QrPaymentModule](../../src/modules/qr-payment/qr-payment.module.ts#L8) — Thanh toán QR.

- Imports: `[TypeOrmModule.forFeature([QrPaymentEntity]), CrmModule]`.
- Providers: `[QrPaymentService]`.
- Exports: `[QrPaymentService]`.
- Controllers: [QrPaymentController](../../src/modules/qr-payment/qr-payment.controller.ts#L33).
- Entities trong domain: [QrPaymentEntity](../../src/modules/qr-payment/qr-payment.entity.ts#L6).
- DTO: [CreateQrPaymentDto](../../src/modules/qr-payment/dto/create-qr-payment.dto.ts#L6), [UpdateQrPaymentDto](../../src/modules/qr-payment/dto/create-qr-payment.dto.ts#L44), [GetQrPaymentDto](../../src/modules/qr-payment/dto/get-qr-payment.dto.ts#L7), [QrPaymentResponseDto](../../src/modules/qr-payment/dto/qr-payment.dto.ts#L6), [QrPaymentListResponseDto](../../src/modules/qr-payment/dto/qr-payment.dto.ts#L30).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[QrPaymentService](../../src/modules/qr-payment/qr-payment.service.ts#L13): repositories/dependencies `qrPaymentRepo: Repository<QrPaymentEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/qr-payment/qr-payment.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/qr-payment/qr-payment.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/qr-payment/qr-payment.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/qr-payment/qr-payment.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/qr-payment/qr-payment.service.ts#L37) | crmService.remove |

Giới hạn PARTIAL: Lưu QR content/status; chưa có payment provider/callback đối soát.

## ReceiptModule

[ReceiptModule](../../src/modules/receipt/receipt.module.ts#L8) — Phiếu thu.

- Imports: `[TypeOrmModule.forFeature([ReceiptEntity]), CrmModule]`.
- Providers: `[ReceiptService]`.
- Exports: `[ReceiptService]`.
- Controllers: [ReceiptController](../../src/modules/receipt/receipt.controller.ts#L27).
- Entities trong domain: [ReceiptEntity](../../src/modules/receipt/receipt.entity.ts#L8).
- DTO: [CreateReceiptDto](../../src/modules/receipt/dto/create-receipt.dto.ts#L5), [UpdateReceiptDto](../../src/modules/receipt/dto/create-receipt.dto.ts#L56), [GetReceiptDto](../../src/modules/receipt/dto/get-receipt.dto.ts#L6), [ReceiptResponseDto](../../src/modules/receipt/dto/receipt.dto.ts#L6), [ReceiptListResponseDto](../../src/modules/receipt/dto/receipt.dto.ts#L39).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[ReceiptService](../../src/modules/receipt/receipt.service.ts#L10): repositories/dependencies `receiptRepo: Repository<ReceiptEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/receipt/receipt.service.ts#L18) | crmService.create |
| `findAll` | [source](../../src/modules/receipt/receipt.service.ts#L22) | crmService.findAll |
| `findOne` | [source](../../src/modules/receipt/receipt.service.ts#L26) | crmService.findOne |
| `update` | [source](../../src/modules/receipt/receipt.service.ts#L30) | crmService.update |
| `remove` | [source](../../src/modules/receipt/receipt.service.ts#L34) | crmService.remove |

## RefundModule

[RefundModule](../../src/modules/refund/refund.module.ts#L8) — Hoàn tiền.

- Imports: `[TypeOrmModule.forFeature([RefundEntity]), CrmModule]`.
- Providers: `[RefundService]`.
- Exports: `[RefundService]`.
- Controllers: [RefundController](../../src/modules/refund/refund.controller.ts#L27).
- Entities trong domain: [RefundEntity](../../src/modules/refund/refund.entity.ts#L6).
- DTO: [CreateRefundDto](../../src/modules/refund/dto/create-refund.dto.ts#L5), [UpdateRefundDto](../../src/modules/refund/dto/create-refund.dto.ts#L39), [GetRefundDto](../../src/modules/refund/dto/get-refund.dto.ts#L6), [RefundResponseDto](../../src/modules/refund/dto/refund.dto.ts#L5), [RefundListResponseDto](../../src/modules/refund/dto/refund.dto.ts#L25).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[RefundService](../../src/modules/refund/refund.service.ts#L10): repositories/dependencies `refundRepo: Repository<RefundEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/refund/refund.service.ts#L18) | crmService.create |
| `findAll` | [source](../../src/modules/refund/refund.service.ts#L22) | crmService.findAll |
| `findOne` | [source](../../src/modules/refund/refund.service.ts#L26) | crmService.findOne |
| `update` | [source](../../src/modules/refund/refund.service.ts#L30) | crmService.update |
| `remove` | [source](../../src/modules/refund/refund.service.ts#L34) | crmService.remove |

## RoleModule

[RoleModule](../../src/modules/role/role.module.ts#L8) — Vai trò.

- Imports: `[TypeOrmModule.forFeature([RoleEntity]), CrmModule]`.
- Providers: `[RoleService]`.
- Exports: `[RoleService]`.
- Controllers: [RoleController](../../src/modules/role/role.controller.ts#L27).
- Entities trong domain: [RoleEntity](../../src/modules/role/role.entity.ts#L4).
- DTO: [CreateRoleDto](../../src/modules/role/dto/create-role.dto.ts#L4), [UpdateRoleDto](../../src/modules/role/dto/create-role.dto.ts#L16), [GetRoleDto](../../src/modules/role/dto/get-role.dto.ts#L5), [RoleResponseDto](../../src/modules/role/dto/role.dto.ts#L5), [RoleListResponseDto](../../src/modules/role/dto/role.dto.ts#L13).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[RoleService](../../src/modules/role/role.service.ts#L10): repositories/dependencies `roleRepo: Repository<RoleEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/role/role.service.ts#L18) | crmService.create |
| `findAll` | [source](../../src/modules/role/role.service.ts#L22) | crmService.findAll |
| `findOne` | [source](../../src/modules/role/role.service.ts#L26) | crmService.findOne |
| `update` | [source](../../src/modules/role/role.service.ts#L30) | crmService.update |
| `remove` | [source](../../src/modules/role/role.service.ts#L34) | crmService.remove |

## RolePermissionModule

[RolePermissionModule](../../src/modules/role-permission/role-permission.module.ts#L8) — Gán quyền.

- Imports: `[TypeOrmModule.forFeature([RolePermissionEntity]), CrmModule]`.
- Providers: `[RolePermissionService]`.
- Exports: `[RolePermissionService]`.
- Controllers: [RolePermissionController](../../src/modules/role-permission/role-permission.controller.ts#L33).
- Entities trong domain: [RolePermissionEntity](../../src/modules/role-permission/role-permission.entity.ts#L6).
- DTO: [CreateRolePermissionDto](../../src/modules/role-permission/dto/create-role-permission.dto.ts#L4), [UpdateRolePermissionDto](../../src/modules/role-permission/dto/create-role-permission.dto.ts#L16), [GetRolePermissionDto](../../src/modules/role-permission/dto/get-role-permission.dto.ts#L5), [RolePermissionResponseDto](../../src/modules/role-permission/dto/role-permission.dto.ts#L5), [RolePermissionListResponseDto](../../src/modules/role-permission/dto/role-permission.dto.ts#L13).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[RolePermissionService](../../src/modules/role-permission/role-permission.service.ts#L13): repositories/dependencies `rolePermissionRepo: Repository<RolePermissionEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/role-permission/role-permission.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/role-permission/role-permission.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/role-permission/role-permission.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/role-permission/role-permission.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/role-permission/role-permission.service.ts#L37) | crmService.remove |

## RoomModule

[RoomModule](../../src/modules/room/room.module.ts#L8) — Phòng học.

- Imports: `[TypeOrmModule.forFeature([RoomEntity]), CrmModule]`.
- Providers: `[RoomService]`.
- Exports: `[RoomService]`.
- Controllers: [RoomController](../../src/modules/room/room.controller.ts#L27).
- Entities trong domain: [RoomEntity](../../src/modules/room/room.entity.ts#L5).
- DTO: [CreateRoomDto](../../src/modules/room/dto/create-room.dto.ts#L5), [UpdateRoomDto](../../src/modules/room/dto/create-room.dto.ts#L39), [GetRoomDto](../../src/modules/room/dto/get-room.dto.ts#L6), [RoomResponseDto](../../src/modules/room/dto/room.dto.ts#L5), [RoomListResponseDto](../../src/modules/room/dto/room.dto.ts#L25).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[RoomService](../../src/modules/room/room.service.ts#L10): repositories/dependencies `roomRepo: Repository<RoomEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/room/room.service.ts#L18) | crmService.create |
| `findAll` | [source](../../src/modules/room/room.service.ts#L22) | crmService.findAll |
| `findOne` | [source](../../src/modules/room/room.service.ts#L26) | crmService.findOne |
| `update` | [source](../../src/modules/room/room.service.ts#L30) | crmService.update |
| `remove` | [source](../../src/modules/room/room.service.ts#L34) | crmService.remove |

## ScheduleModule

[ScheduleModule](../../src/modules/schedule/schedule.module.ts#L8) — Buổi học.

- Imports: `[TypeOrmModule.forFeature([ScheduleEntity]), CrmModule]`.
- Providers: `[ScheduleService]`.
- Exports: `[ScheduleService]`.
- Controllers: [ScheduleController](../../src/modules/schedule/schedule.controller.ts#L35).
- Entities trong domain: [ScheduleEntity](../../src/modules/schedule/schedule.entity.ts#L10).
- DTO: [CreateScheduleDto](../../src/modules/schedule/dto/create-schedule.dto.ts#L5), [UpdateScheduleDto](../../src/modules/schedule/dto/create-schedule.dto.ts#L66), [GetScheduleDto](../../src/modules/schedule/dto/get-schedule.dto.ts#L6), [ScheduleSummaryQueryDto](../../src/modules/schedule/dto/schedule-summary-query.dto.ts#L5), [ScheduleSummaryStatisticsDto](../../src/modules/schedule/dto/schedule-summary.dto.ts#L4), [CalendarScheduleDto](../../src/modules/schedule/dto/schedule-summary.dto.ts#L11), [IdNameOptionDto](../../src/modules/schedule/dto/schedule-summary.dto.ts#L40), [ClassOptionDto](../../src/modules/schedule/dto/schedule-summary.dto.ts#L45), [RoomOptionDto](../../src/modules/schedule/dto/schedule-summary.dto.ts#L50), [ScheduleFilterOptionsDto](../../src/modules/schedule/dto/schedule-summary.dto.ts#L54), [ScheduleSummaryResponseDto](../../src/modules/schedule/dto/schedule-summary.dto.ts#L62), [ScheduleResponseDto](../../src/modules/schedule/dto/schedule.dto.ts#L6), [ScheduleListResponseDto](../../src/modules/schedule/dto/schedule.dto.ts#L54).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[ScheduleService](../../src/modules/schedule/schedule.service.ts#L16): repositories/dependencies `scheduleRepo: Repository<ScheduleEntity>; dataSource: DataSource`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/schedule/schedule.service.ts#L25) | crmService.create |
| `findAll` | [source](../../src/modules/schedule/schedule.service.ts#L29) | crmService.findAll |
| `findOne` | [source](../../src/modules/schedule/schedule.service.ts#L33) | crmService.findOne |
| `getSummary` | [source](../../src/modules/schedule/schedule.service.ts#L37) | local/helper/manager trong thân method |
| `createSummaryQuery` | [source](../../src/modules/schedule/schedule.service.ts#L221) | local/helper/manager trong thân method |
| `update` | [source](../../src/modules/schedule/schedule.service.ts#L263) | scheduleRepo.findOne, crmService.update, scheduleRepo.update, crmService.findOne |
| `invalidatesTeacherConfirmation` | [source](../../src/modules/schedule/schedule.service.ts#L282) | local/helper/manager trong thân method |
| `remove` | [source](../../src/modules/schedule/schedule.service.ts#L308) | crmService.remove |

## ScholarshipModule

[ScholarshipModule](../../src/modules/scholarship/scholarship.module.ts#L8) — Học bổng.

- Imports: `[TypeOrmModule.forFeature([ScholarshipEntity]), CrmModule]`.
- Providers: `[ScholarshipService]`.
- Exports: `[ScholarshipService]`.
- Controllers: [ScholarshipController](../../src/modules/scholarship/scholarship.controller.ts#L33).
- Entities trong domain: [ScholarshipEntity](../../src/modules/scholarship/scholarship.entity.ts#L4).
- DTO: [CreateScholarshipDto](../../src/modules/scholarship/dto/create-scholarship.dto.ts#L5), [UpdateScholarshipDto](../../src/modules/scholarship/dto/create-scholarship.dto.ts#L49), [GetScholarshipDto](../../src/modules/scholarship/dto/get-scholarship.dto.ts#L6), [ScholarshipResponseDto](../../src/modules/scholarship/dto/scholarship.dto.ts#L5), [ScholarshipListResponseDto](../../src/modules/scholarship/dto/scholarship.dto.ts#L32).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[ScholarshipService](../../src/modules/scholarship/scholarship.service.ts#L13): repositories/dependencies `scholarshipRepo: Repository<ScholarshipEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/scholarship/scholarship.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/scholarship/scholarship.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/scholarship/scholarship.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/scholarship/scholarship.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/scholarship/scholarship.service.ts#L37) | crmService.remove |

## ScoreModule

[ScoreModule](../../src/modules/score/score.module.ts#L8) — Điểm số.

- Imports: `[TypeOrmModule.forFeature([ScoreEntity]), CrmModule]`.
- Providers: `[ScoreService]`.
- Exports: `[ScoreService]`.
- Controllers: [ScoreController](../../src/modules/score/score.controller.ts#L27).
- Entities trong domain: [ScoreEntity](../../src/modules/score/score.entity.ts#L8).
- DTO: [CreateScoreDto](../../src/modules/score/dto/create-score.dto.ts#L5), [UpdateScoreDto](../../src/modules/score/dto/create-score.dto.ts#L68), [GetScoreDto](../../src/modules/score/dto/get-score.dto.ts#L6), [ScoreResponseDto](../../src/modules/score/dto/score.dto.ts#L5), [ScoreListResponseDto](../../src/modules/score/dto/score.dto.ts#L40).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[ScoreService](../../src/modules/score/score.service.ts#L10): repositories/dependencies `scoreRepo: Repository<ScoreEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/score/score.service.ts#L18) | crmService.create |
| `findAll` | [source](../../src/modules/score/score.service.ts#L22) | crmService.findAll |
| `findOne` | [source](../../src/modules/score/score.service.ts#L26) | crmService.findOne |
| `update` | [source](../../src/modules/score/score.service.ts#L30) | crmService.update |
| `remove` | [source](../../src/modules/score/score.service.ts#L34) | crmService.remove |

## SpecialtyModule

[SpecialtyModule](../../src/modules/specialty/specialty.module.ts#L8) — Chuyên môn.

- Imports: `[TypeOrmModule.forFeature([SpecialtyEntity]), CrmModule]`.
- Providers: `[SpecialtyService]`.
- Exports: `[SpecialtyService]`.
- Controllers: [SpecialtyController](../../src/modules/specialty/specialty.controller.ts#L33).
- Entities trong domain: [SpecialtyEntity](../../src/modules/specialty/specialty.entity.ts#L4).
- DTO: [CreateSpecialtyDto](../../src/modules/specialty/dto/create-specialty.dto.ts#L4), [UpdateSpecialtyDto](../../src/modules/specialty/dto/create-specialty.dto.ts#L21), [GetSpecialtyDto](../../src/modules/specialty/dto/get-specialty.dto.ts#L5), [SpecialtyResponseDto](../../src/modules/specialty/dto/specialty.dto.ts#L5), [SpecialtyListResponseDto](../../src/modules/specialty/dto/specialty.dto.ts#L16).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[SpecialtyService](../../src/modules/specialty/specialty.service.ts#L13): repositories/dependencies `specialtyRepo: Repository<SpecialtyEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/specialty/specialty.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/specialty/specialty.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/specialty/specialty.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/specialty/specialty.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/specialty/specialty.service.ts#L37) | crmService.remove |

## StaffModule

[StaffModule](../../src/modules/staff/staff.module.ts#L8) — Nhân sự.

- Imports: `[TypeOrmModule.forFeature([StaffEntity]), CrmModule]`.
- Providers: `[StaffService]`.
- Exports: `[StaffService]`.
- Controllers: [StaffController](../../src/modules/staff/staff.controller.ts#L28).
- Entities trong domain: [StaffEntity](../../src/modules/staff/staff.entity.ts#L8).
- DTO: [CreateStaffDto](../../src/modules/staff/dto/create-staff.dto.ts#L5), [UpdateStaffDto](../../src/modules/staff/dto/create-staff.dto.ts#L118), [GetStaffDto](../../src/modules/staff/dto/get-staff.dto.ts#L6), [StaffSummaryStatisticsDto](../../src/modules/staff/dto/staff-summary.dto.ts#L3), [DepartmentChartPointDto](../../src/modules/staff/dto/staff-summary.dto.ts#L11), [SpecialtyChartPointDto](../../src/modules/staff/dto/staff-summary.dto.ts#L17), [MonthlyKpiPointDto](../../src/modules/staff/dto/staff-summary.dto.ts#L24), [KpiCompletionPointDto](../../src/modules/staff/dto/staff-summary.dto.ts#L29), [StaffSummaryChartsDto](../../src/modules/staff/dto/staff-summary.dto.ts#L35), [StaffNeedAttentionDto](../../src/modules/staff/dto/staff-summary.dto.ts#L49), [StaffSummaryResponseDto](../../src/modules/staff/dto/staff-summary.dto.ts#L58), [StaffResponseDto](../../src/modules/staff/dto/staff.dto.ts#L5), [StaffListResponseDto](../../src/modules/staff/dto/staff.dto.ts#L70).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[StaffService](../../src/modules/staff/staff.service.ts#L11): repositories/dependencies `staffRepo: Repository<StaffEntity>; dataSource: DataSource`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/staff/staff.service.ts#L20) | crmService.create |
| `findAll` | [source](../../src/modules/staff/staff.service.ts#L24) | crmService.findAll |
| `findOne` | [source](../../src/modules/staff/staff.service.ts#L28) | crmService.findOne |
| `getSummary` | [source](../../src/modules/staff/staff.service.ts#L32) | local/helper/manager trong thân method |
| `update` | [source](../../src/modules/staff/staff.service.ts#L141) | crmService.update |
| `remove` | [source](../../src/modules/staff/staff.service.ts#L145) | crmService.remove |

## StaffCertificateModule

[StaffCertificateModule](../../src/modules/staff-certificate/staff-certificate.module.ts#L8) — Chứng chỉ nhân sự.

- Imports: `[TypeOrmModule.forFeature([StaffCertificateEntity]), CrmModule]`.
- Providers: `[StaffCertificateService]`.
- Exports: `[StaffCertificateService]`.
- Controllers: [StaffCertificateController](../../src/modules/staff-certificate/staff-certificate.controller.ts#L33).
- Entities trong domain: [StaffCertificateEntity](../../src/modules/staff-certificate/staff-certificate.entity.ts#L6).
- DTO: [CreateStaffCertificateDto](../../src/modules/staff-certificate/dto/create-staff-certificate.dto.ts#L5), [UpdateStaffCertificateDto](../../src/modules/staff-certificate/dto/create-staff-certificate.dto.ts#L50), [GetStaffCertificateDto](../../src/modules/staff-certificate/dto/get-staff-certificate.dto.ts#L6), [StaffCertificateResponseDto](../../src/modules/staff-certificate/dto/staff-certificate.dto.ts#L5), [StaffCertificateListResponseDto](../../src/modules/staff-certificate/dto/staff-certificate.dto.ts#L31).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[StaffCertificateService](../../src/modules/staff-certificate/staff-certificate.service.ts#L13): repositories/dependencies `staffCertificateRepo: Repository<StaffCertificateEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/staff-certificate/staff-certificate.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/staff-certificate/staff-certificate.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/staff-certificate/staff-certificate.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/staff-certificate/staff-certificate.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/staff-certificate/staff-certificate.service.ts#L37) | crmService.remove |

## StudentModule

[StudentModule](../../src/modules/student/student.module.ts#L11) — Học viên.

- Imports: `[ TypeOrmModule.forFeature([StudentEntity]), CrmModule, StudentImportModule, ]`.
- Providers: `[StudentService, StudentOperationsService, StudentProfileService]`.
- Exports: `[StudentService]`.
- Controllers: [StudentController](../../src/modules/student/student.controller.ts#L56).
- Entities trong domain: [StudentEntity](../../src/modules/student/student.entity.ts#L7).
- DTO: [AssignStudentSaleDto](../../src/modules/student/dto/assign-student-sale.dto.ts#L4), [StudentSaleOptionsQueryDto](../../src/modules/student/dto/assign-student-sale.dto.ts#L15), [CreateStudentAccountDto](../../src/modules/student/dto/create-student-account.dto.ts#L5), [StudentAccountResponseDto](../../src/modules/student/dto/create-student-account.dto.ts#L17), [CreateStudentDto](../../src/modules/student/dto/create-student.dto.ts#L6), [UpdateStudentDto](../../src/modules/student/dto/create-student.dto.ts#L111), [GetStudentDto](../../src/modules/student/dto/get-student.dto.ts#L6), [StudentProfileQueryDto](../../src/modules/student/dto/student-operations.dto.ts#L16), [StudentStatusActionDto](../../src/modules/student/dto/student-operations.dto.ts#L54), [TransferStudentClassDto](../../src/modules/student/dto/student-operations.dto.ts#L73), [ExtendStudentEnrollmentDto](../../src/modules/student/dto/student-operations.dto.ts#L85), [StudentStatisticsDto](../../src/modules/student/dto/student-summary.dto.ts#L4), [StatusDistributionDto](../../src/modules/student/dto/student-summary.dto.ts#L13), [MonthlyEnrollmentDto](../../src/modules/student/dto/student-summary.dto.ts#L19), [CourseDistributionDto](../../src/modules/student/dto/student-summary.dto.ts#L24), [BranchDistributionDto](../../src/modules/student/dto/student-summary.dto.ts#L30), [StudentChartsDto](../../src/modules/student/dto/student-summary.dto.ts#L36), [StudentSummaryResponseDto](../../src/modules/student/dto/student-summary.dto.ts#L50), [StudentResponseDto](../../src/modules/student/dto/student.dto.ts#L6), [StudentListResponseDto](../../src/modules/student/dto/student.dto.ts#L75).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[StudentOperationsService](../../src/modules/student/student-operations.service.ts#L23): repositories/dependencies `dataSource: DataSource`. Có triển khai riêng; bản đồ phương thức dưới đây dùng để truy vết, nghiệp vụ xem BUSINESS_FLOWS.md.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `requireAdmin` | [source](../../src/modules/student/student-operations.service.ts#L27) | local/helper/manager trong thân method |
| `today` | [source](../../src/modules/student/student-operations.service.ts#L34) | local/helper/manager trong thân method |
| `lockStudent` | [source](../../src/modules/student/student-operations.service.ts#L43) | local/helper/manager trong thân method |
| `validateDate` | [source](../../src/modules/student/student-operations.service.ts#L52) | local/helper/manager trong thân method |
| `audit` | [source](../../src/modules/student/student-operations.service.ts#L70) | local/helper/manager trong thân method |
| `changeStatus` | [source](../../src/modules/student/student-operations.service.ts#L94) | dataSource.transaction |
| `transfer` | [source](../../src/modules/student/student-operations.service.ts#L160) | dataSource.transaction |
| `extend` | [source](../../src/modules/student/student-operations.service.ts#L266) | dataSource.transaction |

[StudentProfileService](../../src/modules/student/student-profile.service.ts#L25): repositories/dependencies `dataSource: DataSource`. Có triển khai riêng; bản đồ phương thức dưới đây dùng để truy vết, nghiệp vụ xem BUSINESS_FLOWS.md.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `getProfile` | [source](../../src/modules/student/student-profile.service.ts#L29) | dataSource.getRepository |

[StudentService](../../src/modules/student/student.service.ts#L11): repositories/dependencies `studentRepo: Repository<StudentEntity>; dataSource: DataSource`. Ủy quyền `create`, `update`, `findAll`, `findOne`, `createStudentAccount`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/student/student.service.ts#L20) | crmService.create |
| `assignSale` | [source](../../src/modules/student/student.service.ts#L24) | crmService.update |
| `getSaleOptions` | [source](../../src/modules/student/student.service.ts#L33) | local/helper/manager trong thân method |
| `findAll` | [source](../../src/modules/student/student.service.ts#L48) | crmService.findAll |
| `findOne` | [source](../../src/modules/student/student.service.ts#L53) | crmService.findOne |
| `createAccount` | [source](../../src/modules/student/student.service.ts#L58) | crmService.createStudentAccount |
| `withAccountInfo` | [source](../../src/modules/student/student.service.ts#L62) | dataSource.getRepository |
| `getSummary` | [source](../../src/modules/student/student.service.ts#L83) | local/helper/manager trong thân method |
| `update` | [source](../../src/modules/student/student.service.ts#L209) | crmService.update |
| `remove` | [source](../../src/modules/student/student.service.ts#L213) | crmService.remove |

## StudentCertificateModule

[StudentCertificateModule](../../src/modules/student-certificate/student-certificate.module.ts#L8) — Chứng chỉ học viên.

- Imports: `[TypeOrmModule.forFeature([StudentCertificateEntity]), CrmModule]`.
- Providers: `[StudentCertificateService]`.
- Exports: `[StudentCertificateService]`.
- Controllers: [StudentCertificateController](../../src/modules/student-certificate/student-certificate.controller.ts#L33).
- Entities trong domain: [StudentCertificateEntity](../../src/modules/student-certificate/student-certificate.entity.ts#L7).
- DTO: [CreateStudentCertificateDto](../../src/modules/student-certificate/dto/create-student-certificate.dto.ts#L5), [UpdateStudentCertificateDto](../../src/modules/student-certificate/dto/create-student-certificate.dto.ts#L59), [GetStudentCertificateDto](../../src/modules/student-certificate/dto/get-student-certificate.dto.ts#L6), [StudentCertificateResponseDto](../../src/modules/student-certificate/dto/student-certificate.dto.ts#L5), [StudentCertificateListResponseDto](../../src/modules/student-certificate/dto/student-certificate.dto.ts#L37).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[StudentCertificateService](../../src/modules/student-certificate/student-certificate.service.ts#L13): repositories/dependencies `studentCertificateRepo: Repository<StudentCertificateEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/student-certificate/student-certificate.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/student-certificate/student-certificate.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/student-certificate/student-certificate.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/student-certificate/student-certificate.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/student-certificate/student-certificate.service.ts#L37) | crmService.remove |

## StudentGuardianModule

[StudentGuardianModule](../../src/modules/student-guardian/student-guardian.module.ts#L8) — Người giám hộ.

- Imports: `[TypeOrmModule.forFeature([StudentGuardianEntity]), CrmModule]`.
- Providers: `[StudentGuardianService]`.
- Exports: `[StudentGuardianService]`.
- Controllers: [StudentGuardianController](../../src/modules/student-guardian/student-guardian.controller.ts#L34).
- Entities trong domain: [StudentGuardianEntity](../../src/modules/student-guardian/student-guardian.entity.ts#L5).
- DTO: [CreateStudentGuardianDto](../../src/modules/student-guardian/dto/create-student-guardian.dto.ts#L5), [UpdateStudentGuardianDto](../../src/modules/student-guardian/dto/create-student-guardian.dto.ts#L35), [GetStudentGuardianDto](../../src/modules/student-guardian/dto/get-student-guardian.dto.ts#L6), [GuardianStatisticsDto](../../src/modules/student-guardian/dto/student-guardian-summary.dto.ts#L3), [CommunicationPointDto](../../src/modules/student-guardian/dto/student-guardian-summary.dto.ts#L10), [GuardianStatusPointDto](../../src/modules/student-guardian/dto/student-guardian-summary.dto.ts#L17), [PaymentByBranchDto](../../src/modules/student-guardian/dto/student-guardian-summary.dto.ts#L23), [GuardianChartsDto](../../src/modules/student-guardian/dto/student-guardian-summary.dto.ts#L29), [RecentCareActivityDto](../../src/modules/student-guardian/dto/student-guardian-summary.dto.ts#L40), [StudentGuardianSummaryResponseDto](../../src/modules/student-guardian/dto/student-guardian-summary.dto.ts#L49), [StudentGuardianResponseDto](../../src/modules/student-guardian/dto/student-guardian.dto.ts#L5), [StudentGuardianListResponseDto](../../src/modules/student-guardian/dto/student-guardian.dto.ts#L22).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[StudentGuardianService](../../src/modules/student-guardian/student-guardian.service.ts#L13): repositories/dependencies `studentGuardianRepo: Repository<StudentGuardianEntity>; dataSource: DataSource`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/student-guardian/student-guardian.service.ts#L22) | crmService.create |
| `findAll` | [source](../../src/modules/student-guardian/student-guardian.service.ts#L26) | crmService.findAll |
| `findOne` | [source](../../src/modules/student-guardian/student-guardian.service.ts#L30) | crmService.findOne |
| `getSummary` | [source](../../src/modules/student-guardian/student-guardian.service.ts#L34) | local/helper/manager trong thân method |
| `deliveryStatusLabel` | [source](../../src/modules/student-guardian/student-guardian.service.ts#L201) | local/helper/manager trong thân method |
| `update` | [source](../../src/modules/student-guardian/student-guardian.service.ts#L212) | crmService.update |
| `remove` | [source](../../src/modules/student-guardian/student-guardian.service.ts#L216) | crmService.remove |

## StudentImportModule

[StudentImportModule](../../src/modules/student-import/student-import.module.ts#L14) — Import Excel học viên và công nợ.

- Imports: `[ TypeOrmModule.forFeature([ StudentEntity, StudentGuardianEntity, EnrollmentEntity, FinanceTransactionEntity, PaymentEntity, ClassEntity, CourseEntity, StaffEntity, ]), CrmModule, ]`.
- Providers: `[StudentImportService]`.
- Exports: `[StudentImportService]`.
- Controllers: Không khai báo.
- Entities trong domain: Không sở hữu entity riêng; xem repositories dưới đây.
- DTO: [ImportSkippedDto](../../src/modules/student-import/dto/import-student.dto.ts#L10), [ImportCreatedDto](../../src/modules/student-import/dto/import-student.dto.ts#L57), [ImportStudentResponseDto](../../src/modules/student-import/dto/import-student.dto.ts#L83).
- Module import trực tiếp: `AppModule`, `StudentModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[StudentImportService](../../src/modules/student-import/student-import.service.ts#L37): repositories/dependencies `dataSource: DataSource`. Ủy quyền `create` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `import` | [source](../../src/modules/student-import/student-import.service.ts#L46) | local/helper/manager trong thân method |
| `processRow` | [source](../../src/modules/student-import/student-import.service.ts#L100) | crmService.create, logger.warn, logger.error |
| `preloadClasses` | [source](../../src/modules/student-import/student-import.service.ts#L356) | local/helper/manager trong thân method |
| `preloadCourses` | [source](../../src/modules/student-import/student-import.service.ts#L376) | local/helper/manager trong thân method |
| `preloadStaff` | [source](../../src/modules/student-import/student-import.service.ts#L393) | local/helper/manager trong thân method |
| `generateTransactionCode` | [source](../../src/modules/student-import/student-import.service.ts#L406) | local/helper/manager trong thân method |
| `todayDate` | [source](../../src/modules/student-import/student-import.service.ts#L423) | local/helper/manager trong thân method |

Giới hạn PARTIAL: Có import nhiều entity nhưng ranh giới transaction theo lệnh create, khả năng row lỗi vẫn để lại dữ liệu một phần.

## StudentStatusHistoryModule

[StudentStatusHistoryModule](../../src/modules/student-status-history/student-status-history.module.ts#L8) — Lịch sử trạng thái học viên.

- Imports: `[TypeOrmModule.forFeature([StudentStatusHistoryEntity]), CrmModule]`.
- Providers: `[StudentStatusHistoryService]`.
- Exports: `[StudentStatusHistoryService]`.
- Controllers: [StudentStatusHistoryController](../../src/modules/student-status-history/student-status-history.controller.ts#L33).
- Entities trong domain: [StudentStatusHistoryEntity](../../src/modules/student-status-history/student-status-history.entity.ts#L7).
- DTO: [CreateStudentStatusHistoryDto](../../src/modules/student-status-history/dto/create-student-status-history.dto.ts#L5), [UpdateStudentStatusHistoryDto](../../src/modules/student-status-history/dto/create-student-status-history.dto.ts#L50), [GetStudentStatusHistoryDto](../../src/modules/student-status-history/dto/get-student-status-history.dto.ts#L5), [StudentStatusHistoryResponseDto](../../src/modules/student-status-history/dto/student-status-history.dto.ts#L6), [StudentStatusHistoryListResponseDto](../../src/modules/student-status-history/dto/student-status-history.dto.ts#L37).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[StudentStatusHistoryService](../../src/modules/student-status-history/student-status-history.service.ts#L13): repositories/dependencies `studentStatusHistoryRepo: Repository<StudentStatusHistoryEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/student-status-history/student-status-history.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/student-status-history/student-status-history.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/student-status-history/student-status-history.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/student-status-history/student-status-history.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/student-status-history/student-status-history.service.ts#L37) | crmService.remove |

## SystemSettingsModule

[SystemSettingsModule](../../src/modules/system-settings/system-settings.module.ts#L4) — Nhân sự, account, roles và permissions.

- Imports: `[]`.
- Providers: `[SystemSettingsService]`.
- Exports: `[]`.
- Controllers: [SystemSettingsController](../../src/modules/system-settings/system-settings.controller.ts#L29).
- Entities trong domain: Không sở hữu entity riêng; xem repositories dưới đây.
- DTO: [SettingsEmployeeDto](../../src/modules/system-settings/system-settings.dto.ts#L22), [SettingsRoleDto](../../src/modules/system-settings/system-settings.dto.ts#L44), [SettingsPermissionsDto](../../src/modules/system-settings/system-settings.dto.ts#L52), [SettingsRolesDto](../../src/modules/system-settings/system-settings.dto.ts#L58), [SettingsLockDto](../../src/modules/system-settings/system-settings.dto.ts#L61), [SettingsPasswordDto](../../src/modules/system-settings/system-settings.dto.ts#L64).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[SystemSettingsService](../../src/modules/system-settings/system-settings.service.ts#L26): repositories/dependencies `db: DataSource`. Có triển khai riêng; bản đồ phương thức dưới đây dùng để truy vết, nghiệp vụ xem BUSINESS_FLOWS.md.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `admin` | [source](../../src/modules/system-settings/system-settings.service.ts#L29) | local/helper/manager trong thân method |
| `write` | [source](../../src/modules/system-settings/system-settings.service.ts#L33) | db.transaction |
| `audit` | [source](../../src/modules/system-settings/system-settings.service.ts#L47) | local/helper/manager trong thân method |
| `snapshot` | [source](../../src/modules/system-settings/system-settings.service.ts#L66) | db.getRepository |
| `validateRoles` | [source](../../src/modules/system-settings/system-settings.service.ts#L151) | local/helper/manager trong thân method |
| `replaceRoles` | [source](../../src/modules/system-settings/system-settings.service.ts#L175) | local/helper/manager trong thân method |
| `saveEmployee` | [source](../../src/modules/system-settings/system-settings.service.ts#L185) | local/helper/manager trong thân method |
| `staffAccount` | [source](../../src/modules/system-settings/system-settings.service.ts#L300) | local/helper/manager trong thân method |
| `lock` | [source](../../src/modules/system-settings/system-settings.service.ts#L313) | local/helper/manager trong thân method |
| `resetPassword` | [source](../../src/modules/system-settings/system-settings.service.ts#L336) | local/helper/manager trong thân method |
| `assignRoles` | [source](../../src/modules/system-settings/system-settings.service.ts#L352) | local/helper/manager trong thân method |
| `validatePermissions` | [source](../../src/modules/system-settings/system-settings.service.ts#L375) | local/helper/manager trong thân method |
| `replacePermissions` | [source](../../src/modules/system-settings/system-settings.service.ts#L384) | local/helper/manager trong thân method |
| `saveRole` | [source](../../src/modules/system-settings/system-settings.service.ts#L395) | local/helper/manager trong thân method |
| `permissions` | [source](../../src/modules/system-settings/system-settings.service.ts#L437) | local/helper/manager trong thân method |
| `removeRole` | [source](../../src/modules/system-settings/system-settings.service.ts#L466) | local/helper/manager trong thân method |

## TransactionPromotionModule

[TransactionPromotionModule](../../src/modules/transaction-promotion/transaction-promotion.module.ts#L8) — Áp dụng khuyến mãi.

- Imports: `[TypeOrmModule.forFeature([TransactionPromotionEntity]), CrmModule]`.
- Providers: `[TransactionPromotionService]`.
- Exports: `[TransactionPromotionService]`.
- Controllers: [TransactionPromotionController](../../src/modules/transaction-promotion/transaction-promotion.controller.ts#L33).
- Entities trong domain: [TransactionPromotionEntity](../../src/modules/transaction-promotion/transaction-promotion.entity.ts#L6).
- DTO: [CreateTransactionPromotionDto](../../src/modules/transaction-promotion/dto/create-transaction-promotion.dto.ts#L5), [UpdateTransactionPromotionDto](../../src/modules/transaction-promotion/dto/create-transaction-promotion.dto.ts#L24), [GetTransactionPromotionDto](../../src/modules/transaction-promotion/dto/get-transaction-promotion.dto.ts#L6), [TransactionPromotionResponseDto](../../src/modules/transaction-promotion/dto/transaction-promotion.dto.ts#L5), [TransactionPromotionListResponseDto](../../src/modules/transaction-promotion/dto/transaction-promotion.dto.ts#L16).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[TransactionPromotionService](../../src/modules/transaction-promotion/transaction-promotion.service.ts#L13): repositories/dependencies `transactionPromotionRepo: Repository<TransactionPromotionEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/transaction-promotion/transaction-promotion.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/transaction-promotion/transaction-promotion.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/transaction-promotion/transaction-promotion.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/transaction-promotion/transaction-promotion.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/transaction-promotion/transaction-promotion.service.ts#L37) | crmService.remove |

## TransactionScholarshipModule

[TransactionScholarshipModule](../../src/modules/transaction-scholarship/transaction-scholarship.module.ts#L8) — Áp dụng học bổng.

- Imports: `[ TypeOrmModule.forFeature([TransactionScholarshipEntity]), CrmModule, ]`.
- Providers: `[TransactionScholarshipService]`.
- Exports: `[TransactionScholarshipService]`.
- Controllers: [TransactionScholarshipController](../../src/modules/transaction-scholarship/transaction-scholarship.controller.ts#L33).
- Entities trong domain: [TransactionScholarshipEntity](../../src/modules/transaction-scholarship/transaction-scholarship.entity.ts#L6).
- DTO: [CreateTransactionScholarshipDto](../../src/modules/transaction-scholarship/dto/create-transaction-scholarship.dto.ts#L5), [UpdateTransactionScholarshipDto](../../src/modules/transaction-scholarship/dto/create-transaction-scholarship.dto.ts#L24), [GetTransactionScholarshipDto](../../src/modules/transaction-scholarship/dto/get-transaction-scholarship.dto.ts#L6), [TransactionScholarshipResponseDto](../../src/modules/transaction-scholarship/dto/transaction-scholarship.dto.ts#L5), [TransactionScholarshipListResponseDto](../../src/modules/transaction-scholarship/dto/transaction-scholarship.dto.ts#L16).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[TransactionScholarshipService](../../src/modules/transaction-scholarship/transaction-scholarship.service.ts#L13): repositories/dependencies `transactionScholarshipRepo: Repository<TransactionScholarshipEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/transaction-scholarship/transaction-scholarship.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/transaction-scholarship/transaction-scholarship.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/transaction-scholarship/transaction-scholarship.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/transaction-scholarship/transaction-scholarship.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/transaction-scholarship/transaction-scholarship.service.ts#L42) | crmService.remove |

## TransactionVoucherModule

[TransactionVoucherModule](../../src/modules/transaction-voucher/transaction-voucher.module.ts#L8) — Áp dụng voucher.

- Imports: `[TypeOrmModule.forFeature([TransactionVoucherEntity]), CrmModule]`.
- Providers: `[TransactionVoucherService]`.
- Exports: `[TransactionVoucherService]`.
- Controllers: [TransactionVoucherController](../../src/modules/transaction-voucher/transaction-voucher.controller.ts#L33).
- Entities trong domain: [TransactionVoucherEntity](../../src/modules/transaction-voucher/transaction-voucher.entity.ts#L6).
- DTO: [CreateTransactionVoucherDto](../../src/modules/transaction-voucher/dto/create-transaction-voucher.dto.ts#L5), [UpdateTransactionVoucherDto](../../src/modules/transaction-voucher/dto/create-transaction-voucher.dto.ts#L24), [GetTransactionVoucherDto](../../src/modules/transaction-voucher/dto/get-transaction-voucher.dto.ts#L6), [TransactionVoucherResponseDto](../../src/modules/transaction-voucher/dto/transaction-voucher.dto.ts#L5), [TransactionVoucherListResponseDto](../../src/modules/transaction-voucher/dto/transaction-voucher.dto.ts#L16).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[TransactionVoucherService](../../src/modules/transaction-voucher/transaction-voucher.service.ts#L13): repositories/dependencies `transactionVoucherRepo: Repository<TransactionVoucherEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/transaction-voucher/transaction-voucher.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/transaction-voucher/transaction-voucher.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/transaction-voucher/transaction-voucher.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/transaction-voucher/transaction-voucher.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/transaction-voucher/transaction-voucher.service.ts#L37) | crmService.remove |

## UserAccountModule

[UserAccountModule](../../src/modules/user-account/user-account.module.ts#L8) — Tài khoản.

- Imports: `[TypeOrmModule.forFeature([UserAccountEntity]), CrmModule]`.
- Providers: `[UserAccountService]`.
- Exports: `[UserAccountService]`.
- Controllers: [UserAccountController](../../src/modules/user-account/user-account.controller.ts#L33).
- Entities trong domain: [UserAccountEntity](../../src/modules/user-account/user-account.entity.ts#L7).
- DTO: [CreateUserAccountDto](../../src/modules/user-account/dto/create-user-account.dto.ts#L6), [UpdateUserAccountDto](../../src/modules/user-account/dto/create-user-account.dto.ts#L57), [GetUserAccountDto](../../src/modules/user-account/dto/get-user-account.dto.ts#L6), [UserAccountResponseDto](../../src/modules/user-account/dto/user-account.dto.ts#L6), [UserAccountListResponseDto](../../src/modules/user-account/dto/user-account.dto.ts#L33).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[UserAccountService](../../src/modules/user-account/user-account.service.ts#L13): repositories/dependencies `userAccountRepo: Repository<UserAccountEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/user-account/user-account.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/user-account/user-account.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/user-account/user-account.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/user-account/user-account.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/user-account/user-account.service.ts#L37) | crmService.remove |

## UserRoleModule

[UserRoleModule](../../src/modules/user-role/user-role.module.ts#L8) — Gán vai trò.

- Imports: `[TypeOrmModule.forFeature([UserRoleEntity]), CrmModule]`.
- Providers: `[UserRoleService]`.
- Exports: `[UserRoleService]`.
- Controllers: [UserRoleController](../../src/modules/user-role/user-role.controller.ts#L33).
- Entities trong domain: [UserRoleEntity](../../src/modules/user-role/user-role.entity.ts#L6).
- DTO: [CreateUserRoleDto](../../src/modules/user-role/dto/create-user-role.dto.ts#L4), [UpdateUserRoleDto](../../src/modules/user-role/dto/create-user-role.dto.ts#L16), [GetUserRoleDto](../../src/modules/user-role/dto/get-user-role.dto.ts#L5), [UserRoleResponseDto](../../src/modules/user-role/dto/user-role.dto.ts#L5), [UserRoleListResponseDto](../../src/modules/user-role/dto/user-role.dto.ts#L13).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[UserRoleService](../../src/modules/user-role/user-role.service.ts#L13): repositories/dependencies `userRoleRepo: Repository<UserRoleEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/user-role/user-role.service.ts#L21) | crmService.create |
| `findAll` | [source](../../src/modules/user-role/user-role.service.ts#L25) | crmService.findAll |
| `findOne` | [source](../../src/modules/user-role/user-role.service.ts#L29) | crmService.findOne |
| `update` | [source](../../src/modules/user-role/user-role.service.ts#L33) | crmService.update |
| `remove` | [source](../../src/modules/user-role/user-role.service.ts#L37) | crmService.remove |

## VoucherModule

[VoucherModule](../../src/modules/voucher/voucher.module.ts#L8) — Voucher.

- Imports: `[TypeOrmModule.forFeature([VoucherEntity]), CrmModule]`.
- Providers: `[VoucherService]`.
- Exports: `[VoucherService]`.
- Controllers: [VoucherController](../../src/modules/voucher/voucher.controller.ts#L27).
- Entities trong domain: [VoucherEntity](../../src/modules/voucher/voucher.entity.ts#L4).
- DTO: [CreateVoucherDto](../../src/modules/voucher/dto/create-voucher.dto.ts#L5), [UpdateVoucherDto](../../src/modules/voucher/dto/create-voucher.dto.ts#L51), [GetVoucherDto](../../src/modules/voucher/dto/get-voucher.dto.ts#L6), [VoucherResponseDto](../../src/modules/voucher/dto/voucher.dto.ts#L5), [VoucherListResponseDto](../../src/modules/voucher/dto/voucher.dto.ts#L32).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[VoucherService](../../src/modules/voucher/voucher.service.ts#L10): repositories/dependencies `voucherRepo: Repository<VoucherEntity>`. Ủy quyền `create`, `findAll`, `findOne`, `update`, `remove` cho CrmService; validation/FK/recalculate dùng registry, không triển khai CRUD độc lập.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/voucher/voucher.service.ts#L18) | crmService.create |
| `findAll` | [source](../../src/modules/voucher/voucher.service.ts#L22) | crmService.findAll |
| `findOne` | [source](../../src/modules/voucher/voucher.service.ts#L26) | crmService.findOne |
| `update` | [source](../../src/modules/voucher/voucher.service.ts#L30) | crmService.update |
| `remove` | [source](../../src/modules/voucher/voucher.service.ts#L34) | crmService.remove |

## WorkspaceModule

[WorkspaceModule](../../src/modules/workspace/workspace.module.ts#L4) — CRM workflows, marketing, chăm sóc, báo cáo.

- Imports: `[]`.
- Providers: `[WorkspaceService]`.
- Exports: `[]`.
- Controllers: [WorkspaceController](../../src/modules/workspace/workspace.controller.ts#L22).
- Entities trong domain: [WorkspaceRecordEntity](../../src/modules/workspace/workspace-record.entity.ts#L4).
- DTO: [WorkspaceRecordDto](../../src/modules/workspace/workspace.dto.ts#L18), [WorkspaceSchedulesDto](../../src/modules/workspace/workspace.dto.ts#L47), [WorkspaceNotifyDto](../../src/modules/workspace/workspace.dto.ts#L56).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[WorkspaceService](../../src/modules/workspace/workspace.service.ts#L98): repositories/dependencies `db: DataSource`. Có triển khai riêng; bản đồ phương thức dưới đây dùng để truy vết, nghiệp vụ xem BUSINESS_FLOWS.md.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `createSchedules` | [source](../../src/modules/workspace/workspace.service.ts#L101) | local/helper/manager trong thân method |
| `notify` | [source](../../src/modules/workspace/workspace.service.ts#L105) | db.getRepository, db.transaction |
| `admin` | [source](../../src/modules/workspace/workspace.service.ts#L158) | local/helper/manager trong thân method |
| `snapshot` | [source](../../src/modules/workspace/workspace.service.ts#L162) | local/helper/manager trong thân method |
| `attendance` | [source](../../src/modules/workspace/workspace.service.ts#L199) | db.transaction |
| `saveRecord` | [source](../../src/modules/workspace/workspace.service.ts#L256) | db.getRepository, db.transaction |
| `removeRecord` | [source](../../src/modules/workspace/workspace.service.ts#L319) | db.transaction |
| `notifications` | [source](../../src/modules/workspace/workspace.service.ts#L359) | db.getRepository |
| `scheduleAlerts` | [source](../../src/modules/workspace/workspace.service.ts#L366) | db.getRepository |
| `readNotifications` | [source](../../src/modules/workspace/workspace.service.ts#L433) | local/helper/manager trong thân method |

## ZoomTokenModule

[ZoomTokenModule](../../src/modules/zoom-token/zoom-token.module.ts#L5) — Cấp token Zoom Video SDK.

- Imports: `[]`.
- Providers: `[ZoomTokenService]`.
- Exports: `[]`.
- Controllers: [ZoomTokenController](../../src/modules/zoom-token/zoom-token.controller.ts#L12).
- Entities trong domain: Không sở hữu entity riêng; xem repositories dưới đây.
- DTO: [CreateZoomTokenDto](../../src/modules/zoom-token/dto/create-zoom-token.dto.ts#L12), [ZoomTokenResponseDto](../../src/modules/zoom-token/dto/zoom-token-response.dto.ts#L3).
- Module import trực tiếp: `AppModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

[ZoomTokenService](../../src/modules/zoom-token/zoom-token.service.ts#L8): repositories/dependencies `không có constructor`. Có triển khai riêng; bản đồ phương thức dưới đây dùng để truy vết, nghiệp vụ xem BUSINESS_FLOWS.md.

| Method | Vị trí | Dependencies gọi trực tiếp |
|---|---|---|
| `create` | [source](../../src/modules/zoom-token/zoom-token.service.ts#L10) | local/helper/manager trong thân method |

Giới hạn PARTIAL: Có cấp SDK JWT, chưa ràng buộc sessionName/role với phân công lớp trong service.

## RealtimeModule

[RealtimeModule](../../src/realtime/realtime.module.ts#L6) — Phát hiện thay đổi và đồng bộ Socket.IO.

- Imports: `[BranchScopeModule]`.
- Providers: `[AuthGuard, RealtimeEvents, UpdatesGateway]`.
- Exports: `[AuthGuard, RealtimeEvents, BranchScopeModule]`.
- Controllers: Không khai báo.
- Entities trong domain: Không sở hữu entity riêng; xem repositories dưới đây.
- DTO: Không có DTO class cục bộ; dùng type/DTO từ module khác khi có.
- Module import trực tiếp: `AppModule`, `LiveClassroomModule`, `PortalModule`.
- Guard/interceptor/middleware: global `AuthGuard`, `PermissionGuard`, `BranchScopeInterceptor`, `ResourceChangesInterceptor`; guard/decorator theo controller xem [API Inventory](API_INVENTORY.md). Không tự suy diễn guard riêng từ việc có bearer Swagger.

## ShiftReportModule — Phase 1

Import trực tiếp từ AppModule; đăng ký 3 repositories. Không có service/controller/DTO/Swagger endpoint. Permissions đi qua CrmSeedService và Settings; không CRM_RESOURCES. [Implementation/file manifest](../features/shift-report/PHASE_1_IMPLEMENTATION.md).

## Shift Report Phase 1

[9 permission definitions](../../src/modules/shift-report/shift-report.permissions.ts) được migration/CrmSeedService seed idempotently và nhóm thành shiftReport/shiftReportTemplate trong Settings. Catalog tổng 209 codes (50×4+9); chỉ link canonical super_admin, không tự grant employee. Không có report endpoint nên chưa có object policy cho owner/department/Leader ở HTTP; đây là gate Phase 2/3. RLS mới reuse 4 policies và named branch triggers qua incremental registration, không backfill/reset ownership cũ. Test cô lập có branch isolation, denied cross-branch FK, PermissionGuard deny/explicit grant và readiness failure. [Evidence](../features/shift-report/PHASE_1_IMPLEMENTATION.md).
