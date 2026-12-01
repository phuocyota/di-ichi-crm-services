# Database Schema — source và migrations

Ngày phân tích: 04/11/2026. Phạm vi: checkout hiện tại, không phải chứng nhận production. [Nguồn composition root](../../src/app.module.ts).

## Verification boundary

**Chưa xác minh schema database thực tế: 0 bảng live đã xác minh.** Checkout không có `.env`; thử kết nối mặc định trong chế độ READ ONLY gặp EPERM, lần đọc cấu hình tiếp theo xác nhận `.env` không tồn tại. Không chọn DB target khác hoặc suy đoán credential. Không đọc row nghiệp vụ, không chạy migration/synchronize/bootstrap.

Source khai báo **61 entity → 61 tên bảng khác nhau**, tất cả có trong CRM_ENTITIES; registry CRUD có 50 resource. Ngoài entity có 3 bảng hạ tầng khai báo bởi migration/helper: `public.socket_io_attachments`, `branch_security.protected_table`, `branch_security.reference_rule`. Tổng inventory khai báo là **64 bảng**, không bao gồm bảng ledger `migrations` do TypeORM có thể tạo khi chạy migration, cũng không phải kết quả introspection production. Có 33 file migration.

ORM là TypeORM, PostgreSQL qua pg; `synchronize:false` ở cả app options và CLI: [src/database/data-source.ts](../../src/database/data-source.ts). Source entities là mô hình ORM hiện tại; migration có thêm policy/trigger/function/index và lịch sử rename/drop. Không thể kết luận migration nào đã áp dụng khi chưa đọc ledger.

## Quy tắc chung

58 entity legacy kế thừa BranchScopedEntity → BaseEntity: [src/common/sql/base.entity.ts](../../src/common/sql/base.entity.ts). Các column kế thừa được liệt kê ở đây, không lặp trong từng bảng. UUID primary key generated; createdAt/updatedAt dùng ORM timestamp decorator (entity không chỉ rõ timestamptz), trong Initial migration là timestamptz: cần introspection để kết luận DB thực. `scope_branch_id` legacy là UUID nullable thuộc BranchScopedEntity, có index được installer RLS bổ sung; BaseEntity chỉ có 5 audit columns. Ba entity Shift Report dùng strict base riêng với NOT NULL scope và timestamptz audit, xem phần bổ sung cuối file. `created_by`/`updated_by` không tự có FK toàn cục từ BaseEntity; một số resource khai báo đè createdBy.

| Property | Column / decorator |
|---|---|
| `scopeBranchId` | `@Column({ name: 'scope_branch_id', type: 'uuid', nullable: true })` |
| `id` | `@PrimaryGeneratedColumn('uuid')` |
| `createdAt` | `@CreateDateColumn({ name: 'created_at' })` |
| `updatedAt` | `@UpdateDateColumn({ name: 'updated_at' })` |
| `updatedBy` | `@Column({ name: 'updated_by', type: 'uuid', nullable: true })` |
| `createdBy` | `@Column({ name: 'created_by', type: 'uuid', nullable: true })` |

## Database inventory

| Table | Entity | Module | Purpose | Relationships |
|---|---|---|---|---|
| `attendance_record` | [AttendanceRecordEntity](../../src/modules/attendance-record/attendance-record.entity.ts#L6) | AttendanceRecordModule | Ghi nhận có mặt | ManyToOne schedule → () => ScheduleEntity; ManyToOne student → () => StudentEntity |
| `audit_log` | [AuditLogEntity](../../src/modules/audit-log/audit-log.entity.ts#L5) | AuditLogModule | Nhật ký thay đổi | ManyToOne actorUser → () => UserAccountEntity |
| `auth_session` | [AuthSessionEntity](../../src/modules/auth-session/auth-session.entity.ts#L5) | AuthSessionModule | Phiên đăng nhập | ManyToOne user → () => UserAccountEntity |
| `branch` | [BranchEntity](../../src/modules/branch/branch.entity.ts#L4) | BranchModule | Cơ sở | Scalar/JSON/UUID reference, không có ORM relation cục bộ |
| `candidate_appointment` | [CandidateAppointmentEntity](../../src/modules/candidate-appointment/candidate-appointment.entity.ts#L8) | CandidateAppointmentModule | Lịch hẹn ứng viên | ManyToOne candidate → () => StudentEntity; ManyToOne branch → () => BranchEntity; ManyToOne assignedStaff → () => StaffEntity; ManyToOne room → () => RoomEntity |
| `class` | [ClassEntity](../../src/modules/class/class.entity.ts#L6) | ClassModule | Lớp học | ManyToOne course → () => CourseEntity |
| `class_document` | [ClassDocumentEntity](../../src/modules/class-document/class-document.entity.ts#L6) | ClassDocumentModule | Gán tài liệu cho lớp | ManyToOne class → () => ClassEntity; ManyToOne document → () => DocumentEntity |
| `class_room` | [ClassRoomEntity](../../src/modules/class-room/class-room.entity.ts#L6) | ClassRoomModule | Phòng học của lớp | ManyToOne class → () => ClassEntity; ManyToOne room → () => RoomEntity |
| `class_staff` | [ClassStaffEntity](../../src/modules/class-staff/class-staff.entity.ts#L6) | ClassStaffModule | Phân công nhân sự lớp | ManyToOne class → () => ClassEntity; ManyToOne staff → () => StaffEntity |
| `class_weekly_schedule` | [ClassWeeklyScheduleEntity](../../src/modules/class-weekly-schedule/class-weekly-schedule.entity.ts#L5) | ClassWeeklyScheduleModule | Lịch học hàng tuần | ManyToOne class → () => ClassEntity |
| `course` | [CourseEntity](../../src/modules/course/course.entity.ts#L4) | CourseModule | Khóa học | Scalar/JSON/UUID reference, không có ORM relation cục bộ |
| `debt_schedule` | [DebtScheduleEntity](../../src/modules/debt-schedule/debt-schedule.entity.ts#L6) | DebtScheduleModule | Lịch công nợ | ManyToOne transaction → () => FinanceTransactionEntity |
| `department` | [DepartmentEntity](../../src/modules/department/department.entity.ts#L4) | DepartmentModule | Bộ phận | Scalar/JSON/UUID reference, không có ORM relation cục bộ |
| `document` | [DocumentEntity](../../src/modules/document/document.entity.ts#L6) | DocumentModule | Tài liệu | ManyToOne file → () => FileObjectEntity; ManyToOne owner → () => UserAccountEntity |
| `enrollment` | [EnrollmentEntity](../../src/modules/enrollment/enrollment.entity.ts#L6) | EnrollmentModule | Ghi danh | ManyToOne student → () => StudentEntity; ManyToOne class → () => ClassEntity |
| `file_object` | [FileObjectEntity](../../src/modules/file-object/file-object.entity.ts#L5) | FileObjectModule | Tệp tin | ManyToOne uploadedByRelation → () => UserAccountEntity |
| `finance_transaction` | [FinanceTransactionEntity](../../src/modules/finance-transaction/finance-transaction.entity.ts#L9) | FinanceTransactionModule | Khoản phải thu | ManyToOne student → () => StudentEntity; ManyToOne class → () => ClassEntity; ManyToOne branch → () => BranchEntity; ManyToOne collector → () => StaffEntity |
| `homework` | [HomeworkEntity](../../src/modules/homework/homework.entity.ts#L7) | HomeworkModule | Bài tập | ManyToOne class → () => ClassEntity; ManyToOne schedule → () => ScheduleEntity |
| `homework_submission` | [HomeworkSubmissionEntity](../../src/modules/homework-submission/homework-submission.entity.ts#L8) | HomeworkSubmissionModule | Bài nộp | ManyToOne homework → () => HomeworkEntity; ManyToOne student → () => StudentEntity; ManyToOne markedByRelation → () => UserAccountEntity |
| `library_lesson` | [LibraryLessonEntity](../../src/modules/lesson-library/lesson-library.entity.ts#L11) | LessonLibraryModule | Thư viện bài giảng và asset | OneToMany assets → () => LibraryAssetEntity |
| `library_asset` | [LibraryAssetEntity](../../src/modules/lesson-library/lesson-library.entity.ts#L28) | LessonLibraryModule | Thư viện bài giảng và asset | ManyToOne lesson → () => LibraryLessonEntity |
| `classroom_participant_permission` | [ClassroomParticipantPermissionEntity](../../src/modules/live-classroom/classroom-participant-permission.entity.ts#L6) | LiveClassroomModule | Lịch online, quyền participant, whiteboard | ManyToOne schedule → () => ScheduleEntity; ManyToOne student → () => StudentEntity |
| `livekit_participant_session` | [LiveKitParticipantSessionEntity](../../src/modules/livekit/livekit-participant-session.entity.ts#L6) | LiveKitModule | Media room, webhook và lịch sử phiên | ManyToOne livekitSession → () => LiveKitSessionEntity; ManyToOne user → () => UserAccountEntity |
| `livekit_recording` | [LiveKitRecordingEntity](../../src/modules/livekit/livekit-recording.entity.ts#L7) | LiveKitModule | Media room, webhook và lịch sử phiên | ManyToOne livekitSession → () => LiveKitSessionEntity; ManyToOne fileObject → () => FileObjectEntity |
| `livekit_session` | [LiveKitSessionEntity](../../src/modules/livekit/livekit-session.entity.ts#L6) | LiveKitModule | Media room, webhook và lịch sử phiên | ManyToOne schedule → () => ScheduleEntity |
| `manual_discount` | [ManualDiscountEntity](../../src/modules/manual-discount/manual-discount.entity.ts#L6) | ManualDiscountModule | Giảm giá thủ công | ManyToOne transaction → () => FinanceTransactionEntity; ManyToOne approvedByRelation → () => UserAccountEntity |
| `message_channel` | [MessageChannelEntity](../../src/modules/message-channel/message-channel.entity.ts#L5) | MessageChannelModule | Kênh gửi tin | ManyToOne messageJob → () => MessageJobEntity |
| `message_job` | [MessageJobEntity](../../src/modules/message-job/message-job.entity.ts#L6) | MessageJobModule | Tác vụ gửi tin | ManyToOne createdByUser → () => UserAccountEntity |
| `message_recipient` | [MessageRecipientEntity](../../src/modules/message-recipient/message-recipient.entity.ts#L6) | MessageRecipientModule | Người nhận tin | ManyToOne messageJob → () => MessageJobEntity |
| `notification` | [NotificationEntity](../../src/modules/notification/notification.entity.ts#L5) | NotificationModule | Thông báo | ManyToOne user → () => UserAccountEntity |
| `payment` | [PaymentEntity](../../src/modules/payment/payment.entity.ts#L7) | PaymentModule | Thanh toán | ManyToOne transaction → () => FinanceTransactionEntity; ManyToOne collector → () => StaffEntity |
| `permission` | [PermissionEntity](../../src/modules/permission/permission.entity.ts#L4) | PermissionModule | Quyền | Scalar/JSON/UUID reference, không có ORM relation cục bộ |
| `portal_record` | [PortalRecordEntity](../../src/modules/portal/portal-record.entity.ts#L6) | PortalModule | Cổng Teacher/Student, giáo án, quiz, E-learning | ManyToOne class → () => ClassEntity |
| `position` | [PositionEntity](../../src/modules/position/position.entity.ts#L4) | PositionModule | Chức vụ | Scalar/JSON/UUID reference, không có ORM relation cục bộ |
| `promotion` | [PromotionEntity](../../src/modules/promotion/promotion.entity.ts#L4) | PromotionModule | Khuyến mãi | Scalar/JSON/UUID reference, không có ORM relation cục bộ |
| `qr_payment` | [QrPaymentEntity](../../src/modules/qr-payment/qr-payment.entity.ts#L6) | QrPaymentModule | Thanh toán QR | ManyToOne transaction → () => FinanceTransactionEntity |
| `receipt` | [ReceiptEntity](../../src/modules/receipt/receipt.entity.ts#L8) | ReceiptModule | Phiếu thu | ManyToOne payment → () => PaymentEntity; ManyToOne transaction → () => FinanceTransactionEntity; ManyToOne issuedByRelation → () => UserAccountEntity; ManyToOne cancelledByRelation → () => UserAccountEntity |
| `refund` | [RefundEntity](../../src/modules/refund/refund.entity.ts#L6) | RefundModule | Hoàn tiền | ManyToOne transaction → () => FinanceTransactionEntity; ManyToOne payment → () => PaymentEntity |
| `role` | [RoleEntity](../../src/modules/role/role.entity.ts#L4) | RoleModule | Vai trò | Scalar/JSON/UUID reference, không có ORM relation cục bộ |
| `role_permission` | [RolePermissionEntity](../../src/modules/role-permission/role-permission.entity.ts#L6) | RolePermissionModule | Gán quyền | ManyToOne role → () => RoleEntity; ManyToOne permission → () => PermissionEntity |
| `room` | [RoomEntity](../../src/modules/room/room.entity.ts#L5) | RoomModule | Phòng học | ManyToOne branch → () => BranchEntity |
| `schedule` | [ScheduleEntity](../../src/modules/schedule/schedule.entity.ts#L10) | ScheduleModule | Buổi học | ManyToOne class → () => ClassEntity; ManyToOne teacher → () => StaffEntity; ManyToOne room → () => RoomEntity; ManyToOne branch → () => BranchEntity; ManyToOne parentSchedule → () => ScheduleEntity; ManyToOne teacherConfirmer → () => UserAccountEntity |
| `scholarship` | [ScholarshipEntity](../../src/modules/scholarship/scholarship.entity.ts#L4) | ScholarshipModule | Học bổng | Scalar/JSON/UUID reference, không có ORM relation cục bộ |
| `score` | [ScoreEntity](../../src/modules/score/score.entity.ts#L8) | ScoreModule | Điểm số | ManyToOne student → () => StudentEntity; ManyToOne class → () => ClassEntity; ManyToOne schedule → () => ScheduleEntity; ManyToOne teacher → () => StaffEntity |
| `specialty` | [SpecialtyEntity](../../src/modules/specialty/specialty.entity.ts#L4) | SpecialtyModule | Chuyên môn | Scalar/JSON/UUID reference, không có ORM relation cục bộ |
| `staff` | [StaffEntity](../../src/modules/staff/staff.entity.ts#L8) | StaffModule | Nhân sự | ManyToOne branch → () => BranchEntity; ManyToOne department → () => DepartmentEntity; ManyToOne position → () => PositionEntity; ManyToOne specialty → () => SpecialtyEntity |
| `staff_certificate` | [StaffCertificateEntity](../../src/modules/staff-certificate/staff-certificate.entity.ts#L6) | StaffCertificateModule | Chứng chỉ nhân sự | ManyToOne staff → () => StaffEntity; ManyToOne file → () => FileObjectEntity |
| `student` | [StudentEntity](../../src/modules/student/student.entity.ts#L7) | StudentModule | Học viên | ManyToOne branch → () => BranchEntity; ManyToOne assignedSaleUser → () => UserAccountEntity |
| `student_certificate` | [StudentCertificateEntity](../../src/modules/student-certificate/student-certificate.entity.ts#L7) | StudentCertificateModule | Chứng chỉ học viên | ManyToOne student → () => StudentEntity; ManyToOne course → () => CourseEntity; ManyToOne file → () => FileObjectEntity |
| `student_guardian` | [StudentGuardianEntity](../../src/modules/student-guardian/student-guardian.entity.ts#L5) | StudentGuardianModule | Người giám hộ | ManyToOne student → () => StudentEntity |
| `student_status_history` | [StudentStatusHistoryEntity](../../src/modules/student-status-history/student-status-history.entity.ts#L7) | StudentStatusHistoryModule | Lịch sử trạng thái học viên | ManyToOne student → () => StudentEntity; ManyToOne actor → () => UserAccountEntity |
| `transaction_promotion` | [TransactionPromotionEntity](../../src/modules/transaction-promotion/transaction-promotion.entity.ts#L6) | TransactionPromotionModule | Áp dụng khuyến mãi | ManyToOne transaction → () => FinanceTransactionEntity; ManyToOne promotion → () => PromotionEntity |
| `transaction_scholarship` | [TransactionScholarshipEntity](../../src/modules/transaction-scholarship/transaction-scholarship.entity.ts#L6) | TransactionScholarshipModule | Áp dụng học bổng | ManyToOne transaction → () => FinanceTransactionEntity; ManyToOne scholarship → () => ScholarshipEntity |
| `transaction_voucher` | [TransactionVoucherEntity](../../src/modules/transaction-voucher/transaction-voucher.entity.ts#L6) | TransactionVoucherModule | Áp dụng voucher | ManyToOne transaction → () => FinanceTransactionEntity; ManyToOne voucher → () => VoucherEntity |
| `user` | [UserAccountEntity](../../src/modules/user-account/user-account.entity.ts#L7) | UserAccountModule | Tài khoản | ManyToOne staff → () => StaffEntity; ManyToOne student → () => StudentEntity |
| `user_role` | [UserRoleEntity](../../src/modules/user-role/user-role.entity.ts#L6) | UserRoleModule | Gán vai trò | ManyToOne user → () => UserAccountEntity; ManyToOne role → () => RoleEntity |
| `voucher` | [VoucherEntity](../../src/modules/voucher/voucher.entity.ts#L4) | VoucherModule | Voucher | Scalar/JSON/UUID reference, không có ORM relation cục bộ |
| `crm_workspace_record` | [WorkspaceRecordEntity](../../src/modules/workspace/workspace-record.entity.ts#L4) | WorkspaceModule | CRM workflows, marketing, chăm sóc, báo cáo | Scalar/JSON/UUID reference, không có ORM relation cục bộ |
| `work_attendance_check` | [WorkAttendanceCheckEntity](../../src/modules/work-shifts/work-attendance-check.entity.ts) | WorkShiftsModule | Lịch sử từng lần tự check-in/check-out: `check_at` (mặc định = `created_at`, nhân sự sửa được), `type`, `assignment_id` (id ca trong roster JSON), `reason`, `description` (tự sinh, tạm trống); RLS theo `scope_branch_id` (migration `1794960000000`) | ManyToOne user → () => UserAccountEntity (`users_id`); ManyToOne photo → () => FileObjectEntity (`photo_id`, SET NULL) |
| `public.socket_io_attachments` | Không có ORM entity | Realtime adapter | Payload binary/lớn giữa worker | Không có FK; migration 1793750400000 |
| `branch_security.protected_table` | Không có ORM entity | BranchScope | Danh mục bảng được bảo vệ | PK name text |
| `branch_security.reference_rule` | Không có ORM entity | BranchScope | Quy tắc tham chiếu scalar/JSON và ownership | PK source_table, source_column, target_table, json_key; không có FK SQL |

## Mô hình quan hệ chính

```mermaid
erDiagram
  branch ||--o{ staff : employs
  branch ||--o{ student : owns
  staff ||--o| user : account
  student ||--o| user : account
  course ||--o{ class : contains
  class ||--o{ class_staff : assigns
  staff ||--o{ class_staff : assigned
  class ||--o{ class_room : uses
  room ||--o{ class_room : allocated
  class ||--o{ enrollment : receives
  student ||--o{ enrollment : enrolls
  class ||--o{ schedule : sessions
  staff ||--o{ schedule : teaches
  schedule ||--o{ attendance_record : checks
  class ||--o{ homework : assigns
  homework ||--o{ homework_submission : submissions
  student ||--o{ finance_transaction : owes
  finance_transaction ||--o{ payment : receives
  payment ||--o| receipt : issues
  schedule ||--o| livekit_session : media
  livekit_session ||--o{ livekit_participant_session : tracks
```

Sơ đồ là quan hệ nghiệp vụ theo FK/unique, không khẳng định tên decorator: `user.staff`/`user.student`, `receipt.payment`, `livekit_session.schedule` dùng ManyToOne + unique để đạt cardinality 1:0..1. Nhiều-nhiều qua entity trung gian `class_staff`, `class_room`, `class_document`, `user_role`, `role_permission`, enrollment; không cần tạo lại join table. Join tài chính transaction_promotion/voucher/scholarship mang appliedAmount nên không được thay bằng quan hệ không có payload.

## Columns, constraints và relations từng entity

Các decorator bên dưới là khai báo source nguyên gốc về type, nullable, unique, index, enum, precision/scale, array và cascade; không phải DDL đã introspect. Không ghi giá trị dữ liệu hoặc credential.

### attendance_record

[AttendanceRecordEntity](../../src/modules/attendance-record/attendance-record.entity.ts#L6). Kế thừa BaseEntity.

Constraints/index cấp class: `@Unique('uq_attendance_record_0', ['scheduleId', 'studentId'])`.

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `scheduleId` | `string` | `@Column({ name: 'schedule_id', type: 'uuid' })` |
| `schedule` | `ScheduleEntity` | `@ManyToOne(() => ScheduleEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'schedule_id' })` |
| `studentId` | `string` | `@Column({ name: 'student_id', type: 'uuid' })` |
| `student` | `StudentEntity` | `@ManyToOne(() => StudentEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'student_id' })` |
| `checkedInAt` | `Date` | `@Column({ name: 'checked_in_at', type: 'timestamptz' })` |

Registry constraints (Initial migration đọc registry này): `{"uniques":[{"columns":["scheduleId","studentId"]}]}`.

### audit_log

[AuditLogEntity](../../src/modules/audit-log/audit-log.entity.ts#L5). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `actorUserId` | `string \| null` | `@Column({ name: 'actor_user_id', type: 'uuid', nullable: true })` |
| `actorUser` | `UserAccountEntity \| null` | `@ManyToOne(() => UserAccountEntity, { nullable: true, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'actor_user_id' })` |
| `entityType` | `string` | `@Column({ name: 'entity_type', type: 'varchar' })` |
| `entityId` | `string` | `@Column({ name: 'entity_id', type: 'uuid' })` |
| `action` | `string` | `@Column({ name: 'action', type: 'varchar' })` |
| `beforeData` | `Record<string, unknown> \| null` | `@Column({ name: 'before_data', type: 'jsonb', nullable: true })` |
| `afterData` | `Record<string, unknown> \| null` | `@Column({ name: 'after_data', type: 'jsonb', nullable: true })` |
| `note` | `string \| null` | `@Column({ name: 'note', type: 'text', nullable: true })` |

### auth_session

[AuthSessionEntity](../../src/modules/auth-session/auth-session.entity.ts#L5). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `userId` | `string` | `@Column({ name: 'user_id', type: 'uuid' })` |
| `user` | `UserAccountEntity` | `@ManyToOne(() => UserAccountEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'user_id' })` |
| `refreshTokenHash` | `string` | `@Column({ name: 'refresh_token_hash', type: 'varchar', select: false })` |
| `expiresAt` | `Date` | `@Column({ name: 'expires_at', type: 'timestamptz' })` |
| `revokedAt` | `Date \| null` | `@Column({ name: 'revoked_at', type: 'timestamptz', nullable: true })` |
| `ipAddress` | `string \| null` | `@Column({ name: 'ip_address', type: 'varchar', nullable: true })` |
| `userAgent` | `string \| null` | `@Column({ name: 'user_agent', type: 'text', nullable: true })` |

### branch

[BranchEntity](../../src/modules/branch/branch.entity.ts#L4). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `code` | `string` | `@Column({ name: 'code', type: 'varchar', unique: true })` |
| `name` | `string` | `@Column({ name: 'name', type: 'varchar' })` |
| `address` | `string \| null` | `@Column({ name: 'address', type: 'text', nullable: true })` |
| `status` | `string` | `@Column({ name: 'status', type: 'varchar' })` |

### candidate_appointment

[CandidateAppointmentEntity](../../src/modules/candidate-appointment/candidate-appointment.entity.ts#L8). Kế thừa BaseEntity.

Constraints/index cấp class: `@Index('idx_candidate_appointment_branch_scheduled', [ 'branchId', 'scheduledAt', ])`; `@Index('idx_candidate_appointment_candidate_scheduled', [ 'candidateId', 'scheduledAt', ])`; `@Index('idx_candidate_appointment_staff_scheduled', [ 'assignedStaffId', 'scheduledAt', ])`; `@Check( 'ck_candidate_appointment_type', `"type" IN ('Test đầu vào', 'Tư vấn', 'Đóng học phí', 'Ký hợp đồng')`, )`; `@Check( 'ck_candidate_appointment_status', `"status" IN ('Mới tạo', 'Chờ xác nhận', 'Đã xác nhận', 'Đã hoàn thành', 'Đã hủy')`, )`; `@Check( 'ck_candidate_appointment_time', `"end_at" IS NULL OR "end_at" > "scheduled_at"`, )`.

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `candidateId` | `string \| null` | `@Column({ name: 'candidate_id', type: 'uuid', nullable: true })` |
| `candidate` | `StudentEntity \| null` | `@ManyToOne(() => StudentEntity, { nullable: true, onDelete: 'SET NULL' })` `@JoinColumn({ name: 'candidate_id' })` |
| `customerId` | `string \| null` | `@Column({ name: 'customer_id', type: 'varchar', nullable: true })` |
| `customer` | `string` | `@Column({ name: 'customer', type: 'varchar' })` |
| `phone` | `string` | `@Column({ name: 'phone', type: 'varchar' })` |
| `branchId` | `string` | `@Column({ name: 'branch_id', type: 'uuid' })` |
| `branch` | `BranchEntity` | `@ManyToOne(() => BranchEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'branch_id' })` |
| `assignedStaffId` | `string \| null` | `@Column({ name: 'assigned_staff_id', type: 'uuid', nullable: true })` |
| `assignedStaff` | `StaffEntity \| null` | `@ManyToOne(() => StaffEntity, { nullable: true, onDelete: 'SET NULL' })` `@JoinColumn({ name: 'assigned_staff_id' })` |
| `roomId` | `string \| null` | `@Column({ name: 'room_id', type: 'uuid', nullable: true })` |
| `room` | `RoomEntity \| null` | `@ManyToOne(() => RoomEntity, { nullable: true, onDelete: 'SET NULL' })` `@JoinColumn({ name: 'room_id' })` |
| `roomName` | `string` | `@Column({ name: 'room', type: 'varchar' })` |
| `scheduledAt` | `Date` | `@Column({ name: 'scheduled_at', type: 'timestamptz' })` |
| `endAt` | `Date \| null` | `@Column({ name: 'end_at', type: 'timestamptz', nullable: true })` |
| `type` | `string` | `@Column({ name: 'type', type: 'varchar' })` |
| `content` | `string \| null` | `@Column({ name: 'content', type: 'text', nullable: true })` |
| `status` | `string` | `@Column({ name: 'status', type: 'varchar' })` |
| `result` | `string \| null` | `@Column({ name: 'result', type: 'text', nullable: true })` |
| `reminderAt` | `Date \| null` | `@Column({ name: 'reminder_at', type: 'timestamptz', nullable: true })` |

Registry constraints (Initial migration đọc registry này): `{"indexes":[{"columns":["branchId","scheduledAt"]},{"columns":["candidateId","scheduledAt"]},{"columns":["assignedStaffId","scheduledAt"]}]}`.

### class

[ClassEntity](../../src/modules/class/class.entity.ts#L6). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `plannedSchedule` | `ClassSchedulePlan \| null` | `@Column({ name: 'planned_schedule', type: 'jsonb', nullable: true })` |
| `code` | `string` | `@Column({ name: 'code', type: 'varchar', unique: true })` |
| `courseId` | `string` | `@Column({ name: 'course_id', type: 'uuid' })` |
| `course` | `CourseEntity` | `@ManyToOne(() => CourseEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'course_id' })` |
| `name` | `string` | `@Column({ name: 'name', type: 'varchar' })` |
| `maxSize` | `number` | `@Column({ name: 'max_size', type: 'integer' })` |
| `startDate` | `string` | `@Column({ name: 'start_date', type: 'date' })` |
| `endDate` | `string` | `@Column({ name: 'end_date', type: 'date' })` |
| `status` | `string` | `@Column({ name: 'status', type: 'varchar' })` |
| `note` | `string \| null` | `@Column({ name: 'note', type: 'text', nullable: true })` |
| `deletedAt` | `Date \| null` | `@Column({ name: 'deleted_at', type: 'timestamptz', nullable: true })` |

### class_document

[ClassDocumentEntity](../../src/modules/class-document/class-document.entity.ts#L6). Kế thừa BaseEntity.

Constraints/index cấp class: `@Unique('uq_class_document_0', ['classId', 'documentId'])`.

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `classId` | `string` | `@Column({ name: 'class_id', type: 'uuid' })` |
| `class` | `ClassEntity` | `@ManyToOne(() => ClassEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'class_id' })` |
| `documentId` | `string` | `@Column({ name: 'document_id', type: 'uuid' })` |
| `document` | `DocumentEntity` | `@ManyToOne(() => DocumentEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'document_id' })` |

Registry constraints (Initial migration đọc registry này): `{"uniques":[{"columns":["classId","documentId"]}]}`.

### class_room

[ClassRoomEntity](../../src/modules/class-room/class-room.entity.ts#L6). Kế thừa BaseEntity.

Constraints/index cấp class: `@Unique('uq_class_room_0', ['classId', 'roomId'])`.

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `classId` | `string` | `@Column({ name: 'class_id', type: 'uuid' })` |
| `class` | `ClassEntity` | `@ManyToOne(() => ClassEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'class_id' })` |
| `roomId` | `string` | `@Column({ name: 'room_id', type: 'uuid' })` |
| `room` | `RoomEntity` | `@ManyToOne(() => RoomEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'room_id' })` |

Registry constraints (Initial migration đọc registry này): `{"uniques":[{"columns":["classId","roomId"]}]}`.

### class_staff

[ClassStaffEntity](../../src/modules/class-staff/class-staff.entity.ts#L6). Kế thừa BaseEntity.

Constraints/index cấp class: `@Unique('uq_class_staff_0', ['classId', 'staffId'])`.

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `classId` | `string` | `@Column({ name: 'class_id', type: 'uuid' })` |
| `class` | `ClassEntity` | `@ManyToOne(() => ClassEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'class_id' })` |
| `staffId` | `string` | `@Column({ name: 'staff_id', type: 'uuid' })` |
| `staff` | `StaffEntity` | `@ManyToOne(() => StaffEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'staff_id' })` |
| `role` | `string` | `@Column({ name: 'role', type: 'varchar' })` |

Registry constraints (Initial migration đọc registry này): `{"uniques":[{"columns":["classId","staffId"]}]}`.

### class_weekly_schedule

[ClassWeeklyScheduleEntity](../../src/modules/class-weekly-schedule/class-weekly-schedule.entity.ts#L5). Kế thừa BaseEntity.

Constraints/index cấp class: `@Unique('uq_class_weekly_schedule_0', ['classId', 'weekday', 'startTime'])`.

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `classId` | `string` | `@Column({ name: 'class_id', type: 'uuid' })` |
| `class` | `ClassEntity` | `@ManyToOne(() => ClassEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'class_id' })` |
| `weekday` | `number` | `@Column({ name: 'weekday', type: 'integer' })` |
| `startTime` | `string` | `@Column({ name: 'start_time', type: 'time' })` |
| `endTime` | `string` | `@Column({ name: 'end_time', type: 'time' })` |

Registry constraints (Initial migration đọc registry này): `{"uniques":[{"columns":["classId","weekday","startTime"]}]}`.

### course

[CourseEntity](../../src/modules/course/course.entity.ts#L4). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `code` | `string` | `@Column({ name: 'code', type: 'varchar', unique: true })` |
| `name` | `string` | `@Column({ name: 'name', type: 'varchar' })` |
| `level` | `string \| null` | `@Column({ name: 'level', type: 'varchar', nullable: true })` |
| `ageRange` | `string \| null` | `@Column({ name: 'age_range', type: 'varchar', nullable: true })` |
| `duration` | `string \| null` | `@Column({ name: 'duration', type: 'varchar', nullable: true })` |
| `outputCertificate` | `string \| null` | `@Column({ name: 'output_certificate', type: 'text', nullable: true })` |
| `orientation` | `string \| null` | `@Column({ name: 'orientation', type: 'text', nullable: true })` |
| `defaultTuitionFee` | `number \| null` | `@Column({ name: 'default_tuition_fee', type: 'bigint', nullable: true })` |
| `status` | `string` | `@Column({ name: 'status', type: 'varchar' })` |

### debt_schedule

[DebtScheduleEntity](../../src/modules/debt-schedule/debt-schedule.entity.ts#L6). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `transactionId` | `string` | `@Column({ name: 'transaction_id', type: 'uuid' })` |
| `transaction` | `FinanceTransactionEntity` | `@ManyToOne(() => FinanceTransactionEntity, { nullable: false, onDelete: 'CASCADE', })` `@JoinColumn({ name: 'transaction_id' })` |
| `amount` | `number` | `@Column({ name: 'amount', type: 'bigint' })` |
| `dueDate` | `string` | `@Column({ name: 'due_date', type: 'date' })` |
| `status` | `DebtScheduleStatus` | `@Column({ name: 'status', type: 'varchar' })` |
| `note` | `string \| null` | `@Column({ name: 'note', type: 'text', nullable: true })` |

### department

[DepartmentEntity](../../src/modules/department/department.entity.ts#L10). Kế thừa BaseEntity (không ánh xạ `scope_branch_id`).

Danh mục dùng chung, không thuộc chi nhánh nào ([migration 1794787200000](../../src/database/migrations/1794787200000-MakeDepartmentGlobal.ts)): cột `scope_branch_id` vẫn còn cho cơ chế RLS chung nhưng CHECK `ck_department_global` khóa luôn NULL. Policy `GLOBAL_CATALOG_TABLES` ([branch-security-table.ts](../../src/database/branch-security-table.ts)): mọi chi nhánh đọc được, chỉ kết nối ngoài phạm vi chi nhánh được ghi. Chỉ thêm/sửa trên HRM (`/work-shifts/branches/:branchId/departments`) bởi tài khoản có vai trò toàn cục `super_hrm` (`DepartmentService.assertCanManage`); CRM `/department` chỉ đọc. Migration gộp phòng ban trùng tên (không phân biệt hoa thường/khoảng trắng; giữ bản đang hoạt động, tạo sớm nhất), chuyển FK của nhân sự và `content.departmentId` của hồ sơ chờ HRM rồi xóa bản trùng. Báo cáo cuối ca không bị sửa: bản trùng còn được `shift_report*` tham chiếu được giữ lại ở trạng thái `inactive`. Down không tách lại. `staff`, `shift_report_template`, `shift_report` vẫn thuộc chi nhánh và tham chiếu phòng ban dùng chung.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `code` | `string` | `@Column({ name: 'code', type: 'varchar', unique: true })` |
| `name` | `string` | `@Column({ name: 'name', type: 'varchar' })` |
| `status` | `string` | `@Column({ name: 'status', type: 'varchar' })` |

### document

[DocumentEntity](../../src/modules/document/document.entity.ts#L6). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `fileId` | `string` | `@Column({ name: 'file_id', type: 'uuid' })` |
| `file` | `FileObjectEntity` | `@ManyToOne(() => FileObjectEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'file_id' })` |
| `title` | `string` | `@Column({ name: 'title', type: 'varchar' })` |
| `type` | `string` | `@Column({ name: 'type', type: 'varchar' })` |
| `ownerId` | `string` | `@Column({ name: 'owner_id', type: 'uuid' })` |
| `owner` | `UserAccountEntity` | `@ManyToOne(() => UserAccountEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'owner_id' })` |

### enrollment

[EnrollmentEntity](../../src/modules/enrollment/enrollment.entity.ts#L6). Kế thừa BaseEntity.

Constraints/index cấp class: `@Index('uq_enrollment_partial_0', ['studentId', 'classId'], { unique: true, where: 'is_current = true', })`.

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `studentId` | `string` | `@Column({ name: 'student_id', type: 'uuid' })` |
| `student` | `StudentEntity` | `@ManyToOne(() => StudentEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'student_id' })` |
| `classId` | `string` | `@Column({ name: 'class_id', type: 'uuid' })` |
| `class` | `ClassEntity` | `@ManyToOne(() => ClassEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'class_id' })` |
| `enrolledAt` | `string` | `@Column({ name: 'enrolled_at', type: 'date' })` |
| `expiresAt` | `string \| null` | `@Column({ name: 'expires_at', type: 'date', nullable: true })` |
| `endedAt` | `string \| null` | `@Column({ name: 'ended_at', type: 'date', nullable: true })` |
| `status` | `string` | `@Column({ name: 'status', type: 'varchar' })` |
| `reason` | `string \| null` | `@Column({ name: 'reason', type: 'text', nullable: true })` |
| `isCurrent` | `boolean` | `@Column({ name: 'is_current', type: 'boolean', default: true })` |

Registry constraints (Initial migration đọc registry này): `{"uniques":[{"columns":["studentId","classId"],"where":"is_current = true"}]}`.

### file_object

[FileObjectEntity](../../src/modules/file-object/file-object.entity.ts#L5). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `fileName` | `string` | `@Column({ name: 'file_name', type: 'varchar' })` |
| `mimeType` | `string` | `@Column({ name: 'mime_type', type: 'varchar' })` |
| `sizeBytes` | `number` | `@Column({ name: 'size_bytes', type: 'bigint' })` |
| `storageKey` | `string` | `@Column({ name: 'storage_key', type: 'text', unique: true })` |
| `uploadedBy` | `string` | `@Column({ name: 'uploaded_by', type: 'uuid' })` |
| `uploadedByRelation` | `UserAccountEntity` | `@ManyToOne(() => UserAccountEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'uploaded_by' })` |

### finance_transaction

[FinanceTransactionEntity](../../src/modules/finance-transaction/finance-transaction.entity.ts#L9). Kế thừa BaseEntity.

Constraints/index cấp class: `@Index('idx_finance_transaction_0', ['studentId', 'status', 'dueDate'])`.

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `code` | `string` | `@Column({ name: 'code', type: 'varchar', unique: true })` |
| `studentId` | `string` | `@Column({ name: 'student_id', type: 'uuid' })` |
| `student` | `StudentEntity` | `@ManyToOne(() => StudentEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'student_id' })` |
| `classId` | `string` | `@Column({ name: 'class_id', type: 'uuid' })` |
| `class` | `ClassEntity` | `@ManyToOne(() => ClassEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'class_id' })` |
| `branchId` | `string` | `@Column({ name: 'branch_id', type: 'uuid' })` |
| `branch` | `BranchEntity` | `@ManyToOne(() => BranchEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'branch_id' })` |
| `tuitionFee` | `number` | `@Column({ name: 'tuition_fee', type: 'bigint' })` |
| `promotionAmount` | `number` | `@Column({ name: 'promotion_amount', type: 'bigint', default: 0 })` |
| `voucherAmount` | `number` | `@Column({ name: 'voucher_amount', type: 'bigint', default: 0 })` |
| `discountAmount` | `number` | `@Column({ name: 'discount_amount', type: 'bigint', default: 0 })` |
| `scholarshipAmount` | `number` | `@Column({ name: 'scholarship_amount', type: 'bigint', default: 0 })` |
| `payableAmount` | `number` | `@Column({ name: 'payable_amount', type: 'bigint', default: 0 })` |
| `paidAmount` | `number` | `@Column({ name: 'paid_amount', type: 'bigint', default: 0 })` |
| `refundedAmount` | `number` | `@Column({ name: 'refunded_amount', type: 'bigint', default: 0 })` |
| `debtAmount` | `number` | `@Column({ name: 'debt_amount', type: 'bigint', default: 0 })` |
| `status` | `FinanceTransactionStatus` | `@Column({ name: 'status', type: 'varchar' })` |
| `dueDate` | `string` | `@Column({ name: 'due_date', type: 'date' })` |
| `collectorId` | `string \| null` | `@Column({ name: 'collector_id', type: 'uuid', nullable: true })` |
| `collector` | `StaffEntity \| null` | `@ManyToOne(() => StaffEntity, { nullable: true, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'collector_id' })` |
| `note` | `string \| null` | `@Column({ name: 'note', type: 'text', nullable: true })` |

Registry constraints (Initial migration đọc registry này): `{"indexes":[{"columns":["studentId","status","dueDate"]}]}`.

### homework

[HomeworkEntity](../../src/modules/homework/homework.entity.ts#L7). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `classId` | `string` | `@Column({ name: 'class_id', type: 'uuid' })` |
| `class` | `ClassEntity` | `@ManyToOne(() => ClassEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'class_id' })` |
| `scheduleId` | `string \| null` | `@Column({ name: 'schedule_id', type: 'uuid', nullable: true })` |
| `schedule` | `ScheduleEntity \| null` | `@ManyToOne(() => ScheduleEntity, { nullable: true, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'schedule_id' })` |
| `title` | `string` | `@Column({ name: 'title', type: 'varchar' })` |
| `deadline` | `Date` | `@Column({ name: 'deadline', type: 'timestamptz' })` |
| `status` | `HomeworkStatus` | `@Column({ name: 'status', type: 'varchar' })` |
| `note` | `string \| null` | `@Column({ name: 'note', type: 'text', nullable: true })` |

### homework_submission

[HomeworkSubmissionEntity](../../src/modules/homework-submission/homework-submission.entity.ts#L8). Kế thừa BaseEntity.

Constraints/index cấp class: `@Unique('uq_homework_submission_0', ['homeworkId', 'studentId'])`.

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `homeworkId` | `string` | `@Column({ name: 'homework_id', type: 'uuid' })` |
| `homework` | `HomeworkEntity` | `@ManyToOne(() => HomeworkEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'homework_id' })` |
| `studentId` | `string` | `@Column({ name: 'student_id', type: 'uuid' })` |
| `student` | `StudentEntity` | `@ManyToOne(() => StudentEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'student_id' })` |
| `status` | `HomeworkSubmissionStatus` | `@Column({ name: 'status', type: 'varchar' })` |
| `submittedAt` | `Date \| null` | `@Column({ name: 'submitted_at', type: 'timestamptz', nullable: true })` |
| `score` | `number \| null` | `@Column({ name: 'score', type: 'decimal', nullable: true, precision: 10, scale: 2, })` |
| `maxScore` | `number \| null` | `@Column({ name: 'max_score', type: 'decimal', nullable: true, precision: 10, scale: 2, })` |
| `note` | `string \| null` | `@Column({ name: 'note', type: 'text', nullable: true })` |
| `markedBy` | `string \| null` | `@Column({ name: 'marked_by', type: 'uuid', nullable: true })` |
| `markedByRelation` | `UserAccountEntity \| null` | `@ManyToOne(() => UserAccountEntity, { nullable: true, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'marked_by' })` |

Registry constraints (Initial migration đọc registry này): `{"uniques":[{"columns":["homeworkId","studentId"]}]}`.

### library_lesson

[LibraryLessonEntity](../../src/modules/lesson-library/lesson-library.entity.ts#L11). Kế thừa BaseEntity.

Constraints/index cấp class: `@Index(['scopeBranchId', 'status'])`.

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `title` | `string` | `@Column({ type: 'varchar', length: 300 })` |
| `description` | `string` | `@Column({ type: 'text', default: '' })` |
| `subject` | `string` | `@Column({ type: 'varchar', default: '' })` |
| `grade` | `string` | `@Column({ type: 'varchar', default: '' })` |
| `topic` | `string` | `@Column({ type: 'varchar', default: '' })` |
| `status` | `string` | `@Column({ type: 'varchar', default: 'draft' })` |
| `classIds` | `string[]` | `@Column({ name: 'class_ids', type: 'uuid', array: true, default: '{}' })` |
| `audiences` | `string[]` | `@Column({ type: 'varchar', array: true, default: '{TEACHER,STUDENT}' })` |
| `assets` | `LibraryAssetEntity[]` | `@OneToMany(() => LibraryAssetEntity, (a) => a.lesson)` |

### library_asset

[LibraryAssetEntity](../../src/modules/lesson-library/lesson-library.entity.ts#L28). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `lessonId` | `string` | `@Column({ name: 'lesson_id', type: 'uuid' })` |
| `lesson` | `LibraryLessonEntity` | `@ManyToOne(() => LibraryLessonEntity, (l) => l.assets, { onDelete: 'CASCADE', })` `@JoinColumn({ name: 'lesson_id' })` |
| `name` | `string` | `@Column({ type: 'varchar' })` |
| `kind` | `string` | `@Column({ type: 'varchar' })` |
| `url` | `string \| null` | `@Column({ type: 'text', nullable: true })` |
| `mimeType` | `string \| null` | `@Column({ name: 'mime_type', type: 'varchar', nullable: true })` |
| `sizeBytes` | `number` | `@Column({ name: 'size_bytes', type: 'integer', default: 0 })` |
| `storageKey` | `string \| null` | `@Column({ name: 'storage_key', type: 'varchar', nullable: true, select: false, })` |

### classroom_participant_permission

[ClassroomParticipantPermissionEntity](../../src/modules/live-classroom/classroom-participant-permission.entity.ts#L6). Kế thừa BaseEntity.

Constraints/index cấp class: `@Unique('uq_classroom_permission_schedule_student', ['scheduleId', 'studentId'])`; `@Index('idx_classroom_permission_schedule', ['scheduleId'])`.

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `scheduleId` | `string` | `@Column({ name: 'schedule_id', type: 'uuid' })` |
| `schedule` | `ScheduleEntity` | `@ManyToOne(() => ScheduleEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'schedule_id' })` |
| `studentId` | `string` | `@Column({ name: 'student_id', type: 'uuid' })` |
| `student` | `StudentEntity` | `@ManyToOne(() => StudentEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'student_id' })` |
| `canUseMic` | `boolean` | `@Column({ name: 'can_use_mic', type: 'boolean', default: true })` |
| `canUseCamera` | `boolean` | `@Column({ name: 'can_use_camera', type: 'boolean', default: true })` |
| `canShareScreen` | `boolean` | `@Column({ name: 'can_share_screen', type: 'boolean', default: false })` |
| `canWriteBoard` | `boolean` | `@Column({ name: 'can_write_board', type: 'boolean', default: false })` |
| `canControlBoard` | `boolean` | `@Column({ name: 'can_control_board', type: 'boolean', default: false })` |

### livekit_participant_session

[LiveKitParticipantSessionEntity](../../src/modules/livekit/livekit-participant-session.entity.ts#L6). Kế thừa BaseEntity.

Constraints/index cấp class: `@Index('idx_livekit_participant_session_identity', [ 'livekitSessionId', 'identity', 'joinedAt', ])`; `@Index('idx_livekit_participant_session_user', ['userId', 'joinedAt'])`; `@Unique('uq_livekit_participant_sid', ['livekitParticipantSid'])`.

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `livekitSessionId` | `string` | `@Column({ name: 'livekit_session_id', type: 'uuid' })` |
| `livekitSession` | `LiveKitSessionEntity` | `@ManyToOne(() => LiveKitSessionEntity, { nullable: false, onDelete: 'CASCADE', })` `@JoinColumn({ name: 'livekit_session_id' })` |
| `userId` | `string \| null` | `@Column({ name: 'user_id', type: 'uuid', nullable: true })` |
| `user` | `UserAccountEntity \| null` | `@ManyToOne(() => UserAccountEntity, { nullable: true, onDelete: 'SET NULL' })` `@JoinColumn({ name: 'user_id' })` |
| `livekitParticipantSid` | `string \| null` | `@Column({ name: 'livekit_participant_sid', type: 'varchar', nullable: true })` |
| `identity` | `string` | `@Column({ name: 'identity', type: 'varchar', length: 255 })` |
| `joinedAt` | `Date` | `@Column({ name: 'joined_at', type: 'timestamptz' })` |
| `leftAt` | `Date \| null` | `@Column({ name: 'left_at', type: 'timestamptz', nullable: true })` |
| `durationSeconds` | `number \| null` | `@Column({ name: 'duration_seconds', type: 'integer', nullable: true })` |
| `disconnectReason` | `string \| null` | `@Column({ name: 'disconnect_reason', type: 'varchar', nullable: true })` |

### livekit_recording

[LiveKitRecordingEntity](../../src/modules/livekit/livekit-recording.entity.ts#L7). Kế thừa BaseEntity.

Constraints/index cấp class: `@Unique('uq_livekit_recording_egress', ['egressId'])`; `@Index('idx_livekit_recording_session_status', ['livekitSessionId', 'status'])`.

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `livekitSessionId` | `string` | `@Column({ name: 'livekit_session_id', type: 'uuid' })` |
| `livekitSession` | `LiveKitSessionEntity` | `@ManyToOne(() => LiveKitSessionEntity, { nullable: false, onDelete: 'CASCADE', })` `@JoinColumn({ name: 'livekit_session_id' })` |
| `egressId` | `string` | `@Column({ name: 'egress_id', type: 'varchar', length: 255 })` |
| `status` | `LiveKitRecordingStatus` | `@Column({ name: 'status', type: 'enum', enum: LiveKitRecordingStatus, enumName: 'livekit_recording_status_enum', default: LiveKitRecordingStatus.STARTING, })` |
| `fileObjectId` | `string \| null` | `@Column({ name: 'file_object_id', type: 'uuid', nullable: true })` |
| `fileObject` | `FileObjectEntity \| null` | `@ManyToOne(() => FileObjectEntity, { nullable: true, onDelete: 'SET NULL' })` `@JoinColumn({ name: 'file_object_id' })` |
| `outputUrl` | `string \| null` | `@Column({ name: 'output_url', type: 'text', nullable: true })` |
| `startedAt` | `Date \| null` | `@Column({ name: 'started_at', type: 'timestamptz', nullable: true })` |
| `endedAt` | `Date \| null` | `@Column({ name: 'ended_at', type: 'timestamptz', nullable: true })` |
| `errorMessage` | `string \| null` | `@Column({ name: 'error_message', type: 'text', nullable: true })` |

### livekit_session

[LiveKitSessionEntity](../../src/modules/livekit/livekit-session.entity.ts#L6). Kế thừa BaseEntity.

Constraints/index cấp class: `@Unique('uq_livekit_session_schedule', ['scheduleId'])`; `@Unique('uq_livekit_session_room_name', ['roomName'])`; `@Unique('uq_livekit_session_room_sid', ['livekitRoomSid'])`; `@Index('idx_livekit_session_status_started', ['status', 'startedAt'])`.

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `scheduleId` | `string` | `@Column({ name: 'schedule_id', type: 'uuid' })` |
| `schedule` | `ScheduleEntity` | `@ManyToOne(() => ScheduleEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'schedule_id' })` |
| `roomName` | `string` | `@Column({ name: 'room_name', type: 'varchar', length: 255 })` |
| `livekitRoomSid` | `string \| null` | `@Column({ name: 'livekit_room_sid', type: 'varchar', nullable: true })` |
| `status` | `LiveKitSessionStatus` | `@Column({ name: 'status', type: 'enum', enum: LiveKitSessionStatus, enumName: 'livekit_session_status_enum', default: LiveKitSessionStatus.CREATED, })` |
| `startedAt` | `Date \| null` | `@Column({ name: 'started_at', type: 'timestamptz', nullable: true })` |
| `endedAt` | `Date \| null` | `@Column({ name: 'ended_at', type: 'timestamptz', nullable: true })` |
| `metadata` | `Record<string, unknown> \| null` | `@Column({ name: 'metadata', type: 'jsonb', nullable: true })` |

### manual_discount

[ManualDiscountEntity](../../src/modules/manual-discount/manual-discount.entity.ts#L6). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `transactionId` | `string` | `@Column({ name: 'transaction_id', type: 'uuid' })` |
| `transaction` | `FinanceTransactionEntity` | `@ManyToOne(() => FinanceTransactionEntity, { nullable: false, onDelete: 'CASCADE', })` `@JoinColumn({ name: 'transaction_id' })` |
| `amount` | `number` | `@Column({ name: 'amount', type: 'bigint' })` |
| `reason` | `string` | `@Column({ name: 'reason', type: 'text' })` |
| `approvedBy` | `string` | `@Column({ name: 'approved_by', type: 'uuid' })` |
| `approvedByRelation` | `UserAccountEntity` | `@ManyToOne(() => UserAccountEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'approved_by' })` |

### message_channel

[MessageChannelEntity](../../src/modules/message-channel/message-channel.entity.ts#L5). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `messageJobId` | `string` | `@Column({ name: 'message_job_id', type: 'uuid' })` |
| `messageJob` | `MessageJobEntity` | `@ManyToOne(() => MessageJobEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'message_job_id' })` |
| `channel` | `string` | `@Column({ name: 'channel', type: 'varchar' })` |
| `status` | `string` | `@Column({ name: 'status', type: 'varchar' })` |

### message_job

[MessageJobEntity](../../src/modules/message-job/message-job.entity.ts#L6). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `createdByUser` | `UserAccountEntity` | `@ManyToOne(() => UserAccountEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'created_by' })` |
| `audience` | `string` | `@Column({ name: 'audience', type: 'varchar' })` |
| `title` | `string` | `@Column({ name: 'title', type: 'varchar' })` |
| `content` | `string` | `@Column({ name: 'content', type: 'text' })` |
| `status` | `MessageJobStatus` | `@Column({ name: 'status', type: 'varchar' })` |
| `recipientCount` | `number` | `@Column({ name: 'recipient_count', type: 'integer', default: 0 })` |

### message_recipient

[MessageRecipientEntity](../../src/modules/message-recipient/message-recipient.entity.ts#L6). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `messageJobId` | `string` | `@Column({ name: 'message_job_id', type: 'uuid' })` |
| `messageJob` | `MessageJobEntity` | `@ManyToOne(() => MessageJobEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'message_job_id' })` |
| `recipientType` | `string` | `@Column({ name: 'recipient_type', type: 'varchar' })` |
| `recipientId` | `string` | `@Column({ name: 'recipient_id', type: 'uuid' })` |
| `deliveryStatus` | `MessageDeliveryStatus` | `@Column({ name: 'delivery_status', type: 'varchar' })` |
| `deliveredAt` | `Date \| null` | `@Column({ name: 'delivered_at', type: 'timestamptz', nullable: true })` |
| `errorMessage` | `string \| null` | `@Column({ name: 'error_message', type: 'text', nullable: true })` |

### notification

[NotificationEntity](../../src/modules/notification/notification.entity.ts#L5). Kế thừa BaseEntity.

Constraints/index cấp class: `@Index('idx_notification_0', ['userId', 'readAt', 'createdAt'])`.

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `userId` | `string` | `@Column({ name: 'user_id', type: 'uuid' })` |
| `user` | `UserAccountEntity` | `@ManyToOne(() => UserAccountEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'user_id' })` |
| `type` | `string` | `@Column({ name: 'type', type: 'varchar' })` |
| `title` | `string` | `@Column({ name: 'title', type: 'varchar' })` |
| `content` | `string` | `@Column({ name: 'content', type: 'text' })` |
| `targetPath` | `string \| null` | `@Column({ name: 'target_path', type: 'text', nullable: true })` |
| `readAt` | `Date \| null` | `@Column({ name: 'read_at', type: 'timestamptz', nullable: true })` |

Registry constraints (Initial migration đọc registry này): `{"indexes":[{"columns":["userId","readAt","createdAt"]}]}`.

### payment

[PaymentEntity](../../src/modules/payment/payment.entity.ts#L7). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `transactionId` | `string` | `@Column({ name: 'transaction_id', type: 'uuid' })` |
| `transaction` | `FinanceTransactionEntity` | `@ManyToOne(() => FinanceTransactionEntity, { nullable: false, onDelete: 'CASCADE', })` `@JoinColumn({ name: 'transaction_id' })` |
| `amount` | `number` | `@Column({ name: 'amount', type: 'bigint' })` |
| `method` | `string` | `@Column({ name: 'method', type: 'varchar' })` |
| `paidAt` | `string` | `@Column({ name: 'paid_at', type: 'date' })` |
| `externalReference` | `string \| null` | `@Column({ name: 'external_reference', type: 'varchar', nullable: true })` |
| `status` | `PaymentStatus` | `@Column({ name: 'status', type: 'varchar' })` |
| `collectorId` | `string \| null` | `@Column({ name: 'collector_id', type: 'uuid', nullable: true })` |
| `collector` | `StaffEntity \| null` | `@ManyToOne(() => StaffEntity, { nullable: true, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'collector_id' })` |
| `note` | `string \| null` | `@Column({ name: 'note', type: 'text', nullable: true })` |

### permission

[PermissionEntity](../../src/modules/permission/permission.entity.ts#L4). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `code` | `string` | `@Column({ name: 'code', type: 'varchar', unique: true })` |
| `name` | `string` | `@Column({ name: 'name', type: 'varchar' })` |

### portal_record

[PortalRecordEntity](../../src/modules/portal/portal-record.entity.ts#L6). Kế thừa BaseEntity.

Constraints/index cấp class: `@Index('idx_portal_record_class_kind', ['classId', 'kind'])`.

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `classId` | `string \| null` | `@Column({ name: 'class_id', type: 'uuid', nullable: true })` |
| `class` | `ClassEntity` | `@ManyToOne(() => ClassEntity, { onDelete: 'CASCADE', nullable: true })` `@JoinColumn({ name: 'class_id' })` |
| `kind` | `string` | `@Column({ type: 'varchar' })` |
| `ownerId` | `string \| null` | `@Column({ name: 'owner_id', type: 'uuid', nullable: true })` |
| `parentId` | `string \| null` | `@Column({ name: 'parent_id', type: 'uuid', nullable: true })` |
| `content` | `PortalContent` | `@Column({ type: 'jsonb', default: {} })` |

### position

[PositionEntity](../../src/modules/position/position.entity.ts#L4). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `code` | `string` | `@Column({ name: 'code', type: 'varchar', unique: true })` |
| `name` | `string` | `@Column({ name: 'name', type: 'varchar' })` |
| `status` | `string` | `@Column({ name: 'status', type: 'varchar' })` |

### promotion

[PromotionEntity](../../src/modules/promotion/promotion.entity.ts#L4). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `code` | `string` | `@Column({ name: 'code', type: 'varchar', unique: true })` |
| `name` | `string` | `@Column({ name: 'name', type: 'varchar' })` |
| `discountType` | `string` | `@Column({ name: 'discount_type', type: 'varchar' })` |
| `discountValue` | `number` | `@Column({ name: 'discount_value', type: 'bigint' })` |
| `validFrom` | `string` | `@Column({ name: 'valid_from', type: 'date' })` |
| `validTo` | `string` | `@Column({ name: 'valid_to', type: 'date' })` |
| `status` | `string` | `@Column({ name: 'status', type: 'varchar' })` |

### qr_payment

[QrPaymentEntity](../../src/modules/qr-payment/qr-payment.entity.ts#L6). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `transactionId` | `string` | `@Column({ name: 'transaction_id', type: 'uuid' })` |
| `transaction` | `FinanceTransactionEntity` | `@ManyToOne(() => FinanceTransactionEntity, { nullable: false, onDelete: 'CASCADE', })` `@JoinColumn({ name: 'transaction_id' })` |
| `amount` | `number` | `@Column({ name: 'amount', type: 'bigint' })` |
| `qrContent` | `string` | `@Column({ name: 'qr_content', type: 'text' })` |
| `status` | `QrPaymentStatus` | `@Column({ name: 'status', type: 'varchar' })` |
| `expiresAt` | `Date` | `@Column({ name: 'expires_at', type: 'timestamptz' })` |
| `externalReference` | `string \| null` | `@Column({ name: 'external_reference', type: 'varchar', nullable: true })` |

### receipt

[ReceiptEntity](../../src/modules/receipt/receipt.entity.ts#L8). Kế thừa BaseEntity.

Constraints/index cấp class: `@Unique('uq_receipt_0', ['paymentId'])`.

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `code` | `string` | `@Column({ name: 'code', type: 'varchar', unique: true })` |
| `paymentId` | `string` | `@Column({ name: 'payment_id', type: 'uuid' })` |
| `payment` | `PaymentEntity` | `@ManyToOne(() => PaymentEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'payment_id' })` |
| `transactionId` | `string` | `@Column({ name: 'transaction_id', type: 'uuid' })` |
| `transaction` | `FinanceTransactionEntity` | `@ManyToOne(() => FinanceTransactionEntity, { nullable: false, onDelete: 'CASCADE', })` `@JoinColumn({ name: 'transaction_id' })` |
| `status` | `ReceiptStatus` | `@Column({ name: 'status', type: 'varchar' })` |
| `issuedAt` | `Date` | `@Column({ name: 'issued_at', type: 'timestamptz' })` |
| `issuedBy` | `string` | `@Column({ name: 'issued_by', type: 'uuid' })` |
| `issuedByRelation` | `UserAccountEntity` | `@ManyToOne(() => UserAccountEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'issued_by' })` |
| `cancelledAt` | `Date \| null` | `@Column({ name: 'cancelled_at', type: 'timestamptz', nullable: true })` |
| `cancelledBy` | `string \| null` | `@Column({ name: 'cancelled_by', type: 'uuid', nullable: true })` |
| `cancelledByRelation` | `UserAccountEntity \| null` | `@ManyToOne(() => UserAccountEntity, { nullable: true, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'cancelled_by' })` |
| `cancelReason` | `string \| null` | `@Column({ name: 'cancel_reason', type: 'text', nullable: true })` |

Registry constraints (Initial migration đọc registry này): `{"uniques":[{"columns":["paymentId"]}]}`.

### refund

[RefundEntity](../../src/modules/refund/refund.entity.ts#L6). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `transactionId` | `string` | `@Column({ name: 'transaction_id', type: 'uuid' })` |
| `transaction` | `FinanceTransactionEntity` | `@ManyToOne(() => FinanceTransactionEntity, { nullable: false, onDelete: 'CASCADE', })` `@JoinColumn({ name: 'transaction_id' })` |
| `paymentId` | `string \| null` | `@Column({ name: 'payment_id', type: 'uuid', nullable: true })` |
| `payment` | `PaymentEntity \| null` | `@ManyToOne(() => PaymentEntity, { nullable: true, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'payment_id' })` |
| `amount` | `number` | `@Column({ name: 'amount', type: 'bigint' })` |
| `method` | `string` | `@Column({ name: 'method', type: 'varchar' })` |
| `reason` | `string` | `@Column({ name: 'reason', type: 'text' })` |
| `status` | `string` | `@Column({ name: 'status', type: 'varchar' })` |

### role

[RoleEntity](../../src/modules/role/role.entity.ts#L4). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `code` | `string` | `@Column({ name: 'code', type: 'varchar', unique: true })` |
| `name` | `string` | `@Column({ name: 'name', type: 'varchar' })` |

### role_permission

[RolePermissionEntity](../../src/modules/role-permission/role-permission.entity.ts#L6). Kế thừa BaseEntity.

Constraints/index cấp class: `@Unique('uq_role_permission_0', ['roleId', 'permissionId'])`.

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `roleId` | `string` | `@Column({ name: 'role_id', type: 'uuid' })` |
| `role` | `RoleEntity` | `@ManyToOne(() => RoleEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'role_id' })` |
| `permissionId` | `string` | `@Column({ name: 'permission_id', type: 'uuid' })` |
| `permission` | `PermissionEntity` | `@ManyToOne(() => PermissionEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'permission_id' })` |

Registry constraints (Initial migration đọc registry này): `{"uniques":[{"columns":["roleId","permissionId"]}]}`.

### room

[RoomEntity](../../src/modules/room/room.entity.ts#L5). Kế thừa BaseEntity.

Constraints/index cấp class: `@Unique('uq_room_0', ['branchId', 'code'])`.

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `branchId` | `string` | `@Column({ name: 'branch_id', type: 'uuid' })` |
| `branch` | `BranchEntity` | `@ManyToOne(() => BranchEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'branch_id' })` |
| `code` | `string` | `@Column({ name: 'code', type: 'varchar' })` |
| `name` | `string` | `@Column({ name: 'name', type: 'varchar' })` |
| `capacity` | `number` | `@Column({ name: 'capacity', type: 'integer' })` |
| `equipment` | `Record<string, unknown> \| null` | `@Column({ name: 'equipment', type: 'jsonb', nullable: true })` |
| `status` | `string` | `@Column({ name: 'status', type: 'varchar' })` |

Registry constraints (Initial migration đọc registry này): `{"uniques":[{"columns":["branchId","code"]}]}`.

### schedule

[ScheduleEntity](../../src/modules/schedule/schedule.entity.ts#L10). Kế thừa BaseEntity.

Constraints/index cấp class: `@Index('idx_schedule_0', ['teacherId', 'startAt', 'endAt'])`; `@Index('idx_schedule_1', ['roomId', 'startAt', 'endAt'])`.

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `classId` | `string` | `@Column({ name: 'class_id', type: 'uuid' })` |
| `class` | `ClassEntity` | `@ManyToOne(() => ClassEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'class_id' })` |
| `teacherId` | `string` | `@Column({ name: 'teacher_id', type: 'uuid' })` |
| `teacher` | `StaffEntity` | `@ManyToOne(() => StaffEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'teacher_id' })` |
| `roomId` | `string \| null` | `@Column({ name: 'room_id', type: 'uuid', nullable: true })` |
| `room` | `RoomEntity \| null` | `@ManyToOne(() => RoomEntity, { nullable: true, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'room_id' })` |
| `branchId` | `string` | `@Column({ name: 'branch_id', type: 'uuid' })` |
| `branch` | `BranchEntity` | `@ManyToOne(() => BranchEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'branch_id' })` |
| `startAt` | `Date` | `@Column({ name: 'start_at', type: 'timestamptz' })` |
| `endAt` | `Date` | `@Column({ name: 'end_at', type: 'timestamptz' })` |
| `status` | `ScheduleStatus` | `@Column({ name: 'status', type: 'enum', enum: ScheduleStatus, enumName: 'schedule_status_enum', })` |
| `lessonNote` | `string \| null` | `@Column({ name: 'lesson_note', type: 'text', nullable: true })` |
| `teacherNote` | `string \| null` | `@Column({ name: 'teacher_note', type: 'text', nullable: true })` |
| `parentScheduleId` | `string \| null` | `@Column({ name: 'parent_schedule_id', type: 'uuid', nullable: true })` |
| `parentSchedule` | `ScheduleEntity \| null` | `@ManyToOne(() => ScheduleEntity, { nullable: true, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'parent_schedule_id' })` |
| `cancelledAt` | `Date \| null` | `@Column({ name: 'cancelled_at', type: 'timestamptz', nullable: true })` |
| `teacherConfirmedAt` | `Date \| null` | `@Column({ name: 'teacher_confirmed_at', type: 'timestamptz', nullable: true })` |
| `teacherConfirmedBy` | `string \| null` | `@Column({ name: 'teacher_confirmed_by', type: 'uuid', nullable: true })` |
| `teacherConfirmer` | `UserAccountEntity \| null` | `@ManyToOne(() => UserAccountEntity, { nullable: true, onDelete: 'SET NULL' })` `@JoinColumn({ name: 'teacher_confirmed_by' })` |
| `livekitRoomCreatedAt` | `Date \| null` | `@Column({ name: 'livekit_room_created_at', type: 'timestamptz', nullable: true, })` |

Registry constraints (Initial migration đọc registry này): `{"indexes":[{"columns":["teacherId","startAt","endAt"]},{"columns":["roomId","startAt","endAt"]}]}`.

### scholarship

[ScholarshipEntity](../../src/modules/scholarship/scholarship.entity.ts#L4). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `code` | `string` | `@Column({ name: 'code', type: 'varchar', unique: true })` |
| `name` | `string` | `@Column({ name: 'name', type: 'varchar' })` |
| `discountType` | `string` | `@Column({ name: 'discount_type', type: 'varchar' })` |
| `discountValue` | `number` | `@Column({ name: 'discount_value', type: 'bigint' })` |
| `validFrom` | `string` | `@Column({ name: 'valid_from', type: 'date' })` |
| `validTo` | `string` | `@Column({ name: 'valid_to', type: 'date' })` |
| `status` | `string` | `@Column({ name: 'status', type: 'varchar' })` |

### score

[ScoreEntity](../../src/modules/score/score.entity.ts#L8). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `studentId` | `string` | `@Column({ name: 'student_id', type: 'uuid' })` |
| `student` | `StudentEntity` | `@ManyToOne(() => StudentEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'student_id' })` |
| `classId` | `string` | `@Column({ name: 'class_id', type: 'uuid' })` |
| `class` | `ClassEntity` | `@ManyToOne(() => ClassEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'class_id' })` |
| `scheduleId` | `string \| null` | `@Column({ name: 'schedule_id', type: 'uuid', nullable: true })` |
| `schedule` | `ScheduleEntity \| null` | `@ManyToOne(() => ScheduleEntity, { nullable: true, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'schedule_id' })` |
| `teacherId` | `string` | `@Column({ name: 'teacher_id', type: 'uuid' })` |
| `teacher` | `StaffEntity` | `@ManyToOne(() => StaffEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'teacher_id' })` |
| `title` | `string` | `@Column({ name: 'title', type: 'varchar' })` |
| `subject` | `string` | `@Column({ name: 'subject', type: 'varchar' })` |
| `scoreDate` | `string` | `@Column({ name: 'score_date', type: 'date' })` |
| `score` | `number` | `@Column({ name: 'score', type: 'decimal', precision: 10, scale: 2 })` |
| `maxScore` | `number` | `@Column({ name: 'max_score', type: 'decimal', precision: 10, scale: 2 })` |
| `rank` | `number \| null` | `@Column({ name: 'rank', type: 'integer', nullable: true })` |
| `note` | `string \| null` | `@Column({ name: 'note', type: 'text', nullable: true })` |

### specialty

[SpecialtyEntity](../../src/modules/specialty/specialty.entity.ts#L4). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `code` | `string` | `@Column({ name: 'code', type: 'varchar', unique: true })` |
| `name` | `string` | `@Column({ name: 'name', type: 'varchar' })` |
| `status` | `string` | `@Column({ name: 'status', type: 'varchar' })` |

### staff

[StaffEntity](../../src/modules/staff/staff.entity.ts#L8). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `code` | `string` | `@Column({ name: 'code', type: 'varchar', unique: true })` |
| `branchId` | `string` | `@Column({ name: 'branch_id', type: 'uuid' })` |
| `branch` | `BranchEntity` | `@ManyToOne(() => BranchEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'branch_id' })` |
| `departmentId` | `string \| null` | `@Column({ name: 'department_id', type: 'uuid', nullable: true })` |
| `department` | `DepartmentEntity \| null` | `@ManyToOne(() => DepartmentEntity, { nullable: true, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'department_id' })` |
| `positionId` | `string \| null` | `@Column({ name: 'position_id', type: 'uuid', nullable: true })` |
| `position` | `PositionEntity \| null` | `@ManyToOne(() => PositionEntity, { nullable: true, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'position_id' })` |
| `specialtyId` | `string \| null` | `@Column({ name: 'specialty_id', type: 'uuid', nullable: true })` |
| `specialty` | `SpecialtyEntity \| null` | `@ManyToOne(() => SpecialtyEntity, { nullable: true, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'specialty_id' })` |
| `name` | `string` | `@Column({ name: 'name', type: 'varchar' })` |
| `type` | `string` | `@Column({ name: 'type', type: 'varchar' })` |
| `phone` | `string \| null` | `@Column({ name: 'phone', type: 'varchar', nullable: true })` |
| `email` | `string \| null` | `@Column({ name: 'email', type: 'varchar', nullable: true, unique: true })` |
| `status` | `string` | `@Column({ name: 'status', type: 'varchar' })` |
| `startDate` | `string \| null` | `@Column({ name: 'start_date', type: 'date', nullable: true })` |
| `birthDate` | `string \| null` | `@Column({ name: 'birth_date', type: 'date', nullable: true })` |
| `gender` | `string \| null` | `@Column({ name: 'gender', type: 'varchar', nullable: true })` |
| `citizenId` | `string \| null` | `@Column({ name: 'citizen_id', type: 'varchar', nullable: true, unique: true })` |
| `address` | `string \| null` | `@Column({ name: 'address', type: 'text', nullable: true })` |
| `major` | `string \| null` | `@Column({ name: 'major', type: 'varchar', nullable: true })` |
| `degree` | `string \| null` | `@Column({ name: 'degree', type: 'varchar', nullable: true })` |
| `experienceYears` | `number \| null` | `@Column({ name: 'experience_years', type: 'integer', nullable: true })` |
| `languages` | `Record<string, unknown> \| null` | `@Column({ name: 'languages', type: 'jsonb', nullable: true })` |
| `skills` | `Record<string, unknown> \| null` | `@Column({ name: 'skills', type: 'jsonb', nullable: true })` |
| `deletedAt` | `Date \| null` | `@Column({ name: 'deleted_at', type: 'timestamptz', nullable: true })` |

### staff_certificate

[StaffCertificateEntity](../../src/modules/staff-certificate/staff-certificate.entity.ts#L6). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `staffId` | `string` | `@Column({ name: 'staff_id', type: 'uuid' })` |
| `staff` | `StaffEntity` | `@ManyToOne(() => StaffEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'staff_id' })` |
| `title` | `string` | `@Column({ name: 'title', type: 'varchar' })` |
| `issuer` | `string \| null` | `@Column({ name: 'issuer', type: 'varchar', nullable: true })` |
| `issuedAt` | `string \| null` | `@Column({ name: 'issued_at', type: 'date', nullable: true })` |
| `expiresAt` | `string \| null` | `@Column({ name: 'expires_at', type: 'date', nullable: true })` |
| `noExpiration` | `boolean` | `@Column({ name: 'no_expiration', type: 'boolean', default: false })` |
| `fileId` | `string \| null` | `@Column({ name: 'file_id', type: 'uuid', nullable: true })` |
| `file` | `FileObjectEntity \| null` | `@ManyToOne(() => FileObjectEntity, { nullable: true, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'file_id' })` |
| `note` | `string \| null` | `@Column({ name: 'note', type: 'text', nullable: true })` |

### student

[StudentEntity](../../src/modules/student/student.entity.ts#L7). Kế thừa BaseEntity.

Constraints/index cấp class: `@Index('idx_student_assigned_sale_user', ['assignedSaleUserId'])`.

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `code` | `string` | `@Column({ name: 'code', type: 'varchar', unique: true })` |
| `branchId` | `string` | `@Column({ name: 'branch_id', type: 'uuid' })` |
| `branch` | `BranchEntity` | `@ManyToOne(() => BranchEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'branch_id' })` |
| `assignedSaleUserId` | `string \| null` | `@Column({ name: 'assigned_sale_user_id', type: 'uuid', nullable: true })` |
| `assignedSaleUser` | `UserAccountEntity \| null` | `@ManyToOne(() => UserAccountEntity, { nullable: true, onDelete: 'SET NULL' })` `@JoinColumn({ name: 'assigned_sale_user_id', foreignKeyConstraintName: 'fk_student_assigned_sale_user', })` |
| `name` | `string` | `@Column({ name: 'name', type: 'varchar' })` |
| `gender` | `string \| null` | `@Column({ name: 'gender', type: 'varchar', nullable: true })` |
| `birthDate` | `string \| null` | `@Column({ name: 'birth_date', type: 'date', nullable: true })` |
| `birthDateEstimated` | `boolean` | `@Column({ name: 'birth_date_estimated', type: 'boolean', default: false })` |
| `phone` | `string \| null` | `@Column({ name: 'phone', type: 'varchar', nullable: true })` |
| `email` | `string \| null` | `@Column({ name: 'email', type: 'varchar', nullable: true })` |
| `avatarUrl` | `string \| null` | `@Column({ name: 'avatar_url', type: 'text', nullable: true })` |
| `school` | `string \| null` | `@Column({ name: 'school', type: 'varchar', nullable: true })` |
| `className` | `string \| null` | `@Column({ name: 'class_name', type: 'varchar', nullable: true })` |
| `address` | `string \| null` | `@Column({ name: 'address', type: 'text', nullable: true })` |
| `status` | `StudentStatus` | `@Column({ name: 'status', type: 'varchar' })` |
| `enrollmentDate` | `string \| null` | `@Column({ name: 'enrollment_date', type: 'date', nullable: true })` |
| `note` | `string \| null` | `@Column({ name: 'note', type: 'text', nullable: true })` |
| `deletedAt` | `Date \| null` | `@Column({ name: 'deleted_at', type: 'timestamptz', nullable: true })` |

### student_certificate

[StudentCertificateEntity](../../src/modules/student-certificate/student-certificate.entity.ts#L7). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `studentId` | `string` | `@Column({ name: 'student_id', type: 'uuid' })` |
| `student` | `StudentEntity` | `@ManyToOne(() => StudentEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'student_id' })` |
| `courseId` | `string` | `@Column({ name: 'course_id', type: 'uuid' })` |
| `course` | `CourseEntity` | `@ManyToOne(() => CourseEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'course_id' })` |
| `title` | `string` | `@Column({ name: 'title', type: 'varchar' })` |
| `issuedAt` | `string \| null` | `@Column({ name: 'issued_at', type: 'date', nullable: true })` |
| `expectedAt` | `string \| null` | `@Column({ name: 'expected_at', type: 'date', nullable: true })` |
| `status` | `string` | `@Column({ name: 'status', type: 'varchar' })` |
| `issuer` | `string \| null` | `@Column({ name: 'issuer', type: 'varchar', nullable: true })` |
| `score` | `number \| null` | `@Column({ name: 'score', type: 'decimal', nullable: true, precision: 10, scale: 2, })` |
| `fileId` | `string \| null` | `@Column({ name: 'file_id', type: 'uuid', nullable: true })` |
| `file` | `FileObjectEntity \| null` | `@ManyToOne(() => FileObjectEntity, { nullable: true, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'file_id' })` |
| `note` | `string \| null` | `@Column({ name: 'note', type: 'text', nullable: true })` |

### student_guardian

[StudentGuardianEntity](../../src/modules/student-guardian/student-guardian.entity.ts#L5). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `studentId` | `string` | `@Column({ name: 'student_id', type: 'uuid' })` |
| `student` | `StudentEntity` | `@ManyToOne(() => StudentEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'student_id' })` |
| `name` | `string` | `@Column({ name: 'name', type: 'varchar' })` |
| `phone` | `string` | `@Column({ name: 'phone', type: 'varchar' })` |
| `relationship` | `string` | `@Column({ name: 'relationship', type: 'varchar' })` |
| `isPrimary` | `boolean` | `@Column({ name: 'is_primary', type: 'boolean', default: false })` |

### student_status_history

[StudentStatusHistoryEntity](../../src/modules/student-status-history/student-status-history.entity.ts#L7). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `studentId` | `string` | `@Column({ name: 'student_id', type: 'uuid' })` |
| `student` | `StudentEntity` | `@ManyToOne(() => StudentEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'student_id' })` |
| `fromStatus` | `StudentStatus \| null` | `@Column({ name: 'from_status', type: 'varchar', nullable: true })` |
| `toStatus` | `StudentStatus` | `@Column({ name: 'to_status', type: 'varchar' })` |
| `fromDate` | `string \| null` | `@Column({ name: 'from_date', type: 'date', nullable: true })` |
| `toDate` | `string \| null` | `@Column({ name: 'to_date', type: 'date', nullable: true })` |
| `reason` | `string \| null` | `@Column({ name: 'reason', type: 'text', nullable: true })` |
| `actorId` | `string \| null` | `@Column({ name: 'actor_id', type: 'uuid', nullable: true })` |
| `actor` | `UserAccountEntity \| null` | `@ManyToOne(() => UserAccountEntity, { nullable: true, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'actor_id' })` |

### transaction_promotion

[TransactionPromotionEntity](../../src/modules/transaction-promotion/transaction-promotion.entity.ts#L6). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `transactionId` | `string` | `@Column({ name: 'transaction_id', type: 'uuid' })` |
| `transaction` | `FinanceTransactionEntity` | `@ManyToOne(() => FinanceTransactionEntity, { nullable: false, onDelete: 'CASCADE', })` `@JoinColumn({ name: 'transaction_id' })` |
| `promotionId` | `string` | `@Column({ name: 'promotion_id', type: 'uuid' })` |
| `promotion` | `PromotionEntity` | `@ManyToOne(() => PromotionEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'promotion_id' })` |
| `appliedAmount` | `number` | `@Column({ name: 'applied_amount', type: 'bigint' })` |

### transaction_scholarship

[TransactionScholarshipEntity](../../src/modules/transaction-scholarship/transaction-scholarship.entity.ts#L6). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `transactionId` | `string` | `@Column({ name: 'transaction_id', type: 'uuid' })` |
| `transaction` | `FinanceTransactionEntity` | `@ManyToOne(() => FinanceTransactionEntity, { nullable: false, onDelete: 'CASCADE', })` `@JoinColumn({ name: 'transaction_id' })` |
| `scholarshipId` | `string` | `@Column({ name: 'scholarship_id', type: 'uuid' })` |
| `scholarship` | `ScholarshipEntity` | `@ManyToOne(() => ScholarshipEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'scholarship_id' })` |
| `appliedAmount` | `number` | `@Column({ name: 'applied_amount', type: 'bigint' })` |

### transaction_voucher

[TransactionVoucherEntity](../../src/modules/transaction-voucher/transaction-voucher.entity.ts#L6). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `transactionId` | `string` | `@Column({ name: 'transaction_id', type: 'uuid' })` |
| `transaction` | `FinanceTransactionEntity` | `@ManyToOne(() => FinanceTransactionEntity, { nullable: false, onDelete: 'CASCADE', })` `@JoinColumn({ name: 'transaction_id' })` |
| `voucherId` | `string` | `@Column({ name: 'voucher_id', type: 'uuid' })` |
| `voucher` | `VoucherEntity` | `@ManyToOne(() => VoucherEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'voucher_id' })` |
| `appliedAmount` | `number` | `@Column({ name: 'applied_amount', type: 'bigint' })` |

### user

[UserAccountEntity](../../src/modules/user-account/user-account.entity.ts#L7). Kế thừa BaseEntity.

Constraints/index cấp class: `@Index('uq_user_email_normalized', { synchronize: false })`; `@Unique('uq_user_0', ['staffId'])`; `@Unique('uq_user_student', ['studentId'])`.

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `staffId` | `string \| null` | `@Column({ name: 'staff_id', type: 'uuid', nullable: true })` |
| `staff` | `StaffEntity \| null` | `@ManyToOne(() => StaffEntity, { nullable: true, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'staff_id' })` |
| `studentId` | `string \| null` | `@Column({ name: 'student_id', type: 'uuid', nullable: true })` |
| `student` | `StudentEntity \| null` | `@ManyToOne(() => StudentEntity, { nullable: true, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'student_id' })` |
| `email` | `string` | `@Column({ name: 'email', type: 'varchar', unique: true })` |
| `passwordHash` | `string` | `@Column({ name: 'password_hash', type: 'varchar', select: false })` |
| `tokenVersion` | `number` | `@Column({ name: 'token_version', type: 'integer', default: 0 })` |
| `status` | `UserStatus` | `@Column({ name: 'status', type: 'enum', enum: UserStatus, enumName: 'user_status_enum', })` |
| `lastLoginAt` | `Date \| null` | `@Column({ name: 'last_login_at', type: 'timestamptz', nullable: true })` |
| `lockedAt` | `Date \| null` | `@Column({ name: 'locked_at', type: 'timestamptz', nullable: true })` |

Registry constraints (Initial migration đọc registry này): `{"uniques":[{"columns":["staffId"]},{"columns":["studentId"]}]}`.

### user_role

[UserRoleEntity](../../src/modules/user-role/user-role.entity.ts#L6). Kế thừa BaseEntity.

Constraints/index cấp class: `@Unique('uq_user_role_0', ['userId', 'roleId'])`.

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `userId` | `string` | `@Column({ name: 'user_id', type: 'uuid' })` |
| `user` | `UserAccountEntity` | `@ManyToOne(() => UserAccountEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'user_id' })` |
| `roleId` | `string` | `@Column({ name: 'role_id', type: 'uuid' })` |
| `role` | `RoleEntity` | `@ManyToOne(() => RoleEntity, { nullable: false, onDelete: 'CASCADE' })` `@JoinColumn({ name: 'role_id' })` |

Registry constraints (Initial migration đọc registry này): `{"uniques":[{"columns":["userId","roleId"]}]}`.

### voucher

[VoucherEntity](../../src/modules/voucher/voucher.entity.ts#L4). Kế thừa BaseEntity.

Constraints/index cấp class: .

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `code` | `string` | `@Column({ name: 'code', type: 'varchar', unique: true })` |
| `discountType` | `string` | `@Column({ name: 'discount_type', type: 'varchar' })` |
| `discountValue` | `number` | `@Column({ name: 'discount_value', type: 'bigint' })` |
| `validFrom` | `string` | `@Column({ name: 'valid_from', type: 'date' })` |
| `validTo` | `string` | `@Column({ name: 'valid_to', type: 'date' })` |
| `usageLimit` | `number` | `@Column({ name: 'usage_limit', type: 'integer' })` |
| `status` | `string` | `@Column({ name: 'status', type: 'varchar' })` |

### crm_workspace_record

[WorkspaceRecordEntity](../../src/modules/workspace/workspace-record.entity.ts#L4). Kế thừa BaseEntity.

Constraints/index cấp class: `@Index('idx_crm_workspace_kind', ['kind'])`.

| Property | TypeScript | Column definition / relationship |
|---|---|---|
| `kind` | `string` | `@Column({ type: 'varchar' })` |
| `name` | `string` | `@Column({ type: 'varchar' })` |
| `status` | `string` | `@Column({ type: 'varchar', default: 'active' })` |
| `content` | `Record<string, unknown>` | `@Column({ type: 'jsonb', default: {} })` |

## Enum và trạng thái

`@Column(type:enum)` xác định database enum; `varchar` + values trong registry chỉ là validation ứng dụng trừ khi migration tạo enum/check. Không coi mọi file enum là PostgreSQL enum.

| File | Enum và values |
|---|---|
| [src/common/enum/certificate-level.enum.ts](../../src/common/enum/certificate-level.enum.ts) | `CertificateLevel: GOOD_COMPLETION='Hoàn thành tốt', COMPLETION='Hoàn thành', INCOMPLETE='Chưa hoàn thành', PASSED='Đạt', FAILED='Chưa đạt'` |
| [src/common/enum/certificate-subject.enum.ts](../../src/common/enum/certificate-subject.enum.ts) | `CertificateSubject: STEM='STEM', CDS='Công dân số', KNS='Kỹ năng sống'` |
| [src/common/enum/content-type.enum.ts](../../src/common/enum/content-type.enum.ts) | `ContentTypes: TEXT='TEXT', IMAGE='IMAGE', AUDIO='AUDIO'` |
| [src/common/enum/status.enum.ts](../../src/common/enum/status.enum.ts) | `Status: ACTIVE='ACTIVE', INACTIVE='INACTIVE', DELETED='DELETED'` |
| [src/common/enum/student-status.enum.ts](../../src/common/enum/student-status.enum.ts) | `StudentStatus: TRIAL='trial', ACTIVE='active', POTENTIAL='potential', STOPPED='stopped', RESERVED='reserved'` |
| [src/common/enum/user-type.enum.ts](../../src/common/enum/user-type.enum.ts) | `UserType: ADMIN='ADMIN', SUPER_ADMIN='SUPER_ADMIN', TEACHER='TEACHER', STUDENT='STUDENT', KINH_DOANH='KINH_DOANH'` |
| [src/modules/debt-schedule/debt-schedule.enum.ts](../../src/modules/debt-schedule/debt-schedule.enum.ts) | `DebtScheduleStatus: PENDING='pending', PAID='paid', OVERDUE='overdue', CANCELLED='cancelled'` |
| [src/modules/finance-transaction/finance-transaction.enum.ts](../../src/modules/finance-transaction/finance-transaction.enum.ts) | `FinanceTransactionStatus: PAID='paid', PARTIAL='partial', DEBT='debt', OVERDUE='overdue', CANCELLED='cancelled'` |
| [src/modules/homework/homework.enum.ts](../../src/modules/homework/homework.enum.ts) | `HomeworkStatus: ASSIGNED='assigned', CLOSED='closed', CANCELLED='cancelled'` |
| [src/modules/homework-submission/homework-submission.enum.ts](../../src/modules/homework-submission/homework-submission.enum.ts) | `HomeworkSubmissionStatus: SUBMITTED='submitted', MISSING='missing', LATE='late'` |
| [src/modules/livekit/livekit.enum.ts](../../src/modules/livekit/livekit.enum.ts) | `LiveKitSessionStatus: CREATED='created', ACTIVE='active', ENDED='ended'`; `LiveKitRecordingStatus: STARTING='starting', ACTIVE='active', COMPLETED='completed', FAILED='failed'` |
| [src/modules/message-job/message-job.enum.ts](../../src/modules/message-job/message-job.enum.ts) | `MessageJobStatus: QUEUED='queued', PROCESSING='processing', COMPLETED='completed', FAILED='failed'` |
| [src/modules/message-recipient/message-recipient.enum.ts](../../src/modules/message-recipient/message-recipient.enum.ts) | `MessageDeliveryStatus: QUEUED='queued', SENT='sent', DELIVERED='delivered', FAILED='failed'` |
| [src/modules/payment/payment.enum.ts](../../src/modules/payment/payment.enum.ts) | `PaymentStatus: PENDING='pending', SUCCESSFUL='successful', CANCELLED='cancelled', REVERSED='reversed'` |
| [src/modules/qr-payment/qr-payment.enum.ts](../../src/modules/qr-payment/qr-payment.enum.ts) | `QrPaymentStatus: PENDING='pending', PAID='paid', EXPIRED='expired', CANCELLED='cancelled'` |
| [src/modules/receipt/receipt.enum.ts](../../src/modules/receipt/receipt.enum.ts) | `ReceiptStatus: ACTIVE='active', CANCELLED='cancelled'` |
| [src/modules/schedule/schedule.enum.ts](../../src/modules/schedule/schedule.enum.ts) | `ScheduleStatus: ACTIVE='active', UPCOMING='upcoming', CHECKED='checked', CONFLICT='conflict', CANCELLED='cancelled', MAKEUP='makeup'` |
| [src/modules/user-account/user-account.enum.ts](../../src/modules/user-account/user-account.enum.ts) | `UserStatus: ACTIVE='ACTIVE', INACTIVE='INACTIVE'` |

## Migration inventory và schema ownership

Initial migration dùng CRM_RESOURCES hiện tại, không đóng băng snapshot schema lịch sử. Vì vậy replay từ database rỗng có thể khác DB nâng cấp lâu năm; không mô tả danh sách entity là kết quả replay thành công. Các migration cùng timestamp cần xem TypeORM ordering và precondition, chưa chạy kiểm chứng ở lượt này.

| Migration | Schema operations tìm thấy trong source |
|---|---|
| [src/database/migrations/1760000000000-InitialCrmSchema.ts](../../src/database/migrations/1760000000000-InitialCrmSchema.ts) | Tạo bảng/FK/index/unique từ registry; seed permission |
| [src/database/migrations/1785810000000-RenameUserAccountToUser.ts](../../src/database/migrations/1785810000000-RenameUserAccountToUser.ts) | hasTable, renameTable |
| [src/database/migrations/1785811000000-ConvertUserStatusToEnum.ts](../../src/database/migrations/1785811000000-ConvertUserStatusToEnum.ts) | hasTable, getTable, query |
| [src/database/migrations/1785812000000-DropAsyncJob.ts](../../src/database/migrations/1785812000000-DropAsyncJob.ts) | dropTable, hasTable, query, createTable, createForeignKeys |
| [src/database/migrations/1785813000000-SimplifyAttendance.ts](../../src/database/migrations/1785813000000-SimplifyAttendance.ts) | hasTable, getTable, addColumn, query, changeColumns, dropUniqueConstraint, dropForeignKey, dropColumns, createUniqueConstraint, createForeignKey, dropTable, createTable, createForeignKeys, addColumns |
| [src/database/migrations/1785814000000-RemoveBranchFromClass.ts](../../src/database/migrations/1785814000000-RemoveBranchFromClass.ts) | hasTable, getTable, dropForeignKey, dropColumn, addColumn, query, createForeignKey |
| [src/database/migrations/1785815000000-MoveClassRoomToJoinTable.ts](../../src/database/migrations/1785815000000-MoveClassRoomToJoinTable.ts) | hasTable, createTable, createForeignKeys, getTable, query, dropForeignKey, dropColumn, addColumn, createForeignKey, dropTable |
| [src/database/migrations/1785816000000-MoveClassTeacherAndCourseToJoinTables.ts](../../src/database/migrations/1785816000000-MoveClassTeacherAndCourseToJoinTables.ts) | hasTable, renameTable, getTable, renameColumn, query, dropForeignKey, dropColumns, addColumn, createForeignKeys, dropTable, createTable |
| [src/database/migrations/1785817000000-NormalizeClassDocumentManyToMany.ts](../../src/database/migrations/1785817000000-NormalizeClassDocumentManyToMany.ts) | hasTable, renameTable, createTable, createForeignKeys, getTable, query, dropForeignKey, dropColumn, addColumn, createForeignKey, dropTable |
| [src/database/migrations/1785818000000-RenameClassRecurrenceToWeeklySchedule.ts](../../src/database/migrations/1785818000000-RenameClassRecurrenceToWeeklySchedule.ts) | hasTable, renameTable, query |
| [src/database/migrations/1785819000000-RenameClassTeacherToClassStaff.ts](../../src/database/migrations/1785819000000-RenameClassTeacherToClassStaff.ts) | hasTable, renameTable, getTable, renameColumn, query |
| [src/database/migrations/1785820000000-RemoveScheduleFromDocument.ts](../../src/database/migrations/1785820000000-RemoveScheduleFromDocument.ts) | hasTable, getTable, dropForeignKey, dropColumn, addColumn, createForeignKey |
| [src/database/migrations/1785821000000-RestoreCourseOnClass.ts](../../src/database/migrations/1785821000000-RestoreCourseOnClass.ts) | hasTable, getTable, addColumn, query, changeColumn, createForeignKey, dropTable, createTable, createForeignKeys, dropForeignKey, dropColumn |
| [src/database/migrations/1785822000000-RemoveRedundantCourseFromClassRelations.ts](../../src/database/migrations/1785822000000-RemoveRedundantCourseFromClassRelations.ts) | hasTable, getTable, dropForeignKey, dropColumn, addColumn, query, changeColumn, createForeignKey |
| [src/database/migrations/1785823000000-ConvertScheduleStatusToEnum.ts](../../src/database/migrations/1785823000000-ConvertScheduleStatusToEnum.ts) | hasTable, getTable, query |
| [src/database/migrations/1785824000000-AddStudentCandidateProfile.ts](../../src/database/migrations/1785824000000-AddStudentCandidateProfile.ts) | hasTable, getTable, addColumn, dropColumn |
| [src/database/migrations/1785825000000-AddCandidateAppointment.ts](../../src/database/migrations/1785825000000-AddCandidateAppointment.ts) | query |
| [src/database/migrations/1785826000000-AdaptAppointmentUiContract.ts](../../src/database/migrations/1785826000000-AdaptAppointmentUiContract.ts) | query |
| [src/database/migrations/1785826500000-BackfillNullStudentStatus.ts](../../src/database/migrations/1785826500000-BackfillNullStudentStatus.ts) | hasTable, getTable, query |
| [src/database/migrations/1785827000000-AddScheduleTeacherConfirmation.ts](../../src/database/migrations/1785827000000-AddScheduleTeacherConfirmation.ts) | hasTable, query |
| [src/database/migrations/1788500000000-AddLiveKitTracking.ts](../../src/database/migrations/1788500000000-AddLiveKitTracking.ts) | query |
| [src/database/migrations/1792108800000-AddCourseProgramDetails.ts](../../src/database/migrations/1792108800000-AddCourseProgramDetails.ts) | query |
| [src/database/migrations/1793145600000-AddStudentAssignedSale.ts](../../src/database/migrations/1793145600000-AddStudentAssignedSale.ts) | query |
| [src/database/migrations/1793232000000-AddEnrollmentExpiry.ts](../../src/database/migrations/1793232000000-AddEnrollmentExpiry.ts) | query |
| [src/database/migrations/1793318400000-AddPortalRecord.ts](../../src/database/migrations/1793318400000-AddPortalRecord.ts) | query |
| [src/database/migrations/1793404800000-CreateLessonLibrary.ts](../../src/database/migrations/1793404800000-CreateLessonLibrary.ts) | query |
| [src/database/migrations/1793404800000-HardenAccountIdentity.ts](../../src/database/migrations/1793404800000-HardenAccountIdentity.ts) | query |
| [src/database/migrations/1793491200000-CreateCrmWorkspaceRecord.ts](../../src/database/migrations/1793491200000-CreateCrmWorkspaceRecord.ts) | query |
| [src/database/migrations/1793491200000-EnforceAdminBranchScope.ts](../../src/database/migrations/1793491200000-EnforceAdminBranchScope.ts) | installBranchSecurity: scope columns, indexes, policies, triggers, functions |
| [src/database/migrations/1793577600000-AllowUnassignedLessonDraft.ts](../../src/database/migrations/1793577600000-AllowUnassignedLessonDraft.ts) | query |
| [src/database/migrations/1793664000000-AddClassPlannedSchedule.ts](../../src/database/migrations/1793664000000-AddClassPlannedSchedule.ts) | query |
| [src/database/migrations/1793750400000-AddSocketClusterAttachments.ts](../../src/database/migrations/1793750400000-AddSocketClusterAttachments.ts) | query |

### Bảng infrastructure không có entity

- `socket_io_attachments`: id bigserial UNIQUE (không khai báo PRIMARY KEY), created_at timestamptz default NOW(), payload bytea; index idx_socket_io_attachments_created. [src/database/migrations/1793750400000-AddSocketClusterAttachments.ts](../../src/database/migrations/1793750400000-AddSocketClusterAttachments.ts).
- `branch_security.protected_table`: name text PRIMARY KEY.
- `branch_security.reference_rule`: source_table/source_column/target_table text NOT NULL; target_column text DEFAULT id; json_key text DEFAULT rỗng; mode text DEFAULT enforce; composite PK trên source_table,source_column,target_table,json_key. Hai bảng bảo mật do [src/database/branch-security.ts](../../src/database/branch-security.ts) tạo; không phải resource CRUD.
- `scope_branch_id` và RLS thuộc migration installer. Không dùng synchronize để xóa column/policy chưa hiểu. `branch_security.ready()` kiểm role không superuser/BYPASSRLS, FORCE/ENABLE RLS, đủ 4 policy và 2 trigger mỗi bảng.

## Soft delete và cascade

BaseEntity không có DeleteDateColumn. Student/Staff/Class có `deletedAt` kiểu Column nullable; lọc phải explicit. CrmService.remove thực hiện repo.remove, trả bản ghi đã xóa; không tự soft-delete. Một số domain service dùng deletedAt theo workflow. Vì thế không gọi mọi DELETE là soft delete. Phần lớn FK CRUD khai báo CASCADE; LiveKit user/file link dùng SET NULL; các decorator từng bảng là bằng chứng chính. Các ref polymorphic trong audit/message/portal JSON không mặc nhiên có FK SQL.

## Duplication và reuse database

| Candidate | Ý nghĩa hiện tại | Kết luận / reuse |
|---|---|---|
| student và potential-candidate | Cùng StudentEntity, khác projection/status và guardian | Không tạo candidate/customer table mới trước khi đối chiếu metadata note và assignment |
| staff teacher và user | Nhân sự khác authentication identity | Liên kết staffId unique; không tạo teacher account table riêng |
| class_staff và schedule.teacher_id | Assignment lớp khác người dạy từng buổi | Giữ riêng; role assistant cũng nằm class_staff |
| class_weekly_schedule, class.planned_schedule, schedule | Mẫu tuần, preview dự kiến, buổi dạy thực tế | Tách intentional; chuyển plan qua convert hiện có |
| attendance_record và portal_record(kind attendance) | Presence timestamp khác trạng thái present/late/absent/excused | Intentional dual representation; cần chung transaction và consistency |
| teacher-plan và elearning-course | Bản soạn khác publication snapshot/version | Không kết luận snapshot thừa; bảo vệ tiến độ/version |
| finance_transaction aggregates và payment/refund/discount | Tổng hợp được tính lại để query/report | Có derived state, phải giữ recalc; đánh giá consistency/concurrency trước khi bỏ |
| student.note JSON text và crm_workspace_record.content | Lead/source/campaign metadata, danh mục marketing/care | Reuse trước; nếu chuẩn hóa cần migration kế hoạch, không tự tạo bảng song song |
| library_lesson/assets, document/file_object, portal material | Thư viện admin chia sẻ, metadata tài liệu CRM, nội dung portal | Business owner và audience khác nhau; cân nhắc dùng storage/permission hiện có |

Không khẳng định có redundant relation hay unused table khi chưa kiểm tra DB và toàn bộ consumer. Xem TECHNICAL_DEBT.md cho rủi ro cụ thể.

## Bổ sung schema Shift Report — Phase 1

| Table / entity | Dữ liệu và ràng buộc chính | Source |
|---|---|---|
| shift_report_template / ShiftReportTemplateEntity | Versioned department template, JSONB definition; unique family/version và partial published; published content immutable | [entity](../../src/modules/shift-report/shift-report-template.entity.ts) |
| shift_report / ShiftReportEntity | Staff/user/department/template FK RESTRICT; unique scope/staff/workDate/shiftCode; optimistic version và draft/context JSONB | [entity](../../src/modules/shift-report/shift-report.entity.ts) |
| shift_report_revision / ShiftReportRevisionEntity | Immutable submit snapshots; one-time review metadata và persisted replay fingerprint | [entity](../../src/modules/shift-report/shift-report-revision.entity.ts) |

[Migration 1793836800000](../../src/database/migrations/1793836800000-AddShiftReportFoundation.ts) quản lý CHECK/index/FK/trigger/RLS; 3 scope NOT NULL, audit timestamptz, không sửa business table cũ. [Column/type/constraints đầy đủ](../features/shift-report/DATABASE_DESIGN.md). Có FK RESTRICT mới nên hard-delete parent đã được tham chiếu sẽ bị chặn. Down từ chối bảng feature có dữ liệu. [Integration verification và missing legacy migration blocker](../features/shift-report/PHASE_1_IMPLEMENTATION.md).


## Online Classroom additive schema — Sprint 1

Registry hiện có 66 entities và 112 ORM foreign keys; CRUD registry vẫn 50 resources. `BaseEntity` giữ nguyên 5 audit columns. Hai bảng mới kế thừa `BranchScopedEntity`, được đăng ký protected_table/reference_rule, ENABLE + FORCE RLS và bốn policy theo branch; grants được sao từ livekit_session.

| Migration | Nội dung | Rollback |
| --- | --- | --- |
| `1793480000000-EnsureClassroomParticipantPermission` | Bù bảng legacy trước EnforceAdminBranchScope1793491200000. Có bảng → không DDL, kể cả index/policy. Timestamp audit là `timestamp`, không đổi sang timestamptz | No-op; không sở hữu bảng có sẵn nên không xóa |
| `1794528000000-ExtendLiveKitSessionLifecycle` | livekit_session: started_by, ended_by, ended_reason, finalized_at, waiting_room_enabled(false), attendance_finalized_at. livekit_participant_session: livekit_room_sid, close_source; index theo session/user/time và partial left_at IS NULL | Xóa đúng các cột/CHECK/index mới; không xóa bảng legacy |
| `1794528000001-AddOnlineSessionParticipantAndWebhookEvent` | Hai bảng online_session_participant và livekit_webhook_event; unique session/user và event_id; FK, CHECK số không âm/enum; history/admission/event indexes; incremental RLS | Ngoài branch context, từ chối khi có dữ liệu; unregister rồi drop hai bảng |

online_session_participant chứa admission/ban theo session, snapshot enrollment, dữ liệu tổng hợp dự phòng cho Sprint 4; FK session/user/student CASCADE, enrollment SET NULL. livekit_webhook_event chỉ là schema trong Sprint 1, chưa ghi payload/event log. Không backfill hoặc ghi attendance_record/portal_record.

TypeORM đang cài 1.1.0: pending được tìm theo tên và sắp timestamp; timestamp cũ không tự bị loại. Kiểm chứng bằng MigrationExecutor thật qua driver pg/PGlite: DB trống, ledger mới hơn, bảng có sẵn + drift, DDL event trigger, constraints/index/FK/RLS, up/down/up. Revert theo **execution id**, không theo timestamp. Không sửa migration lịch sử. Không được suy ra behavior cho runner/version khác; chạy lại test khi nâng TypeORM. Drift trên bảng legacy được giữ nguyên, cần review/preflight riêng trước release, không tự sửa schema đang chạy.

Test: `npm run test:shift-report`; PostgreSQL Docker chưa kiểm vì máy không có docker. Không chạy CLI migration với data-source.ts lên database ngoài test.

Sprint 1 Remediation không thêm migration/cột/enum. `livekit_session.metadata.launch` lưu `{state: starting|started|failed, attempt, at?}` làm reservation có lease60s và kiểm ownership khi activate; status DB vẫn created/active/ended. `metadata.cleanupPending=true` là intent cleanup đã commit, chỉ worker lifecycle xử lý khi finalized; clear sau deleteRoom thành công, giữ khi lỗi để retry qua restart. Finalize giữ ended_at đã có khi Interrupted, finalized_at là thời điểm chốt.
