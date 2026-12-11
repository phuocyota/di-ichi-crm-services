import {
  HomeworkLessonEntity,
  HomeworkLearnerEntity,
  HomeworkAnswerEntity,
} from './homework/homework-lesson.entity';
import { BranchEntity } from './branch/branch.entity';
import { ShiftReportTemplateEntity } from './shift-report/shift-report-template.entity';
import { ShiftReportEntity } from './shift-report/shift-report.entity';
import { ShiftReportRevisionEntity } from './shift-report/shift-report-revision.entity';
import {
  LibraryLessonEntity,
  LibraryAssetEntity,
} from './lesson-library/lesson-library.entity';
import { WorkspaceRecordEntity } from './workspace/workspace-record.entity';
import { PortalRecordEntity } from './portal/portal-record.entity';
import { RoomEntity } from './room/room.entity';
import { CourseEntity } from './course/course.entity';
import { DepartmentEntity } from './department/department.entity';
import { PositionEntity } from './position/position.entity';
import { SpecialtyEntity } from './specialty/specialty.entity';
import { StaffEntity } from './staff/staff.entity';
import { StaffCertificateEntity } from './staff-certificate/staff-certificate.entity';
import { StudentEntity } from './student/student.entity';
import { StudentGuardianEntity } from './student-guardian/student-guardian.entity';
import { CandidateAppointmentEntity } from './candidate-appointment/candidate-appointment.entity';
import { ClassEntity } from './class/class.entity';
import { ClassRoomEntity } from './class-room/class-room.entity';
import { ClassStaffEntity } from './class-staff/class-staff.entity';
import { ClassWeeklyScheduleEntity } from './class-weekly-schedule/class-weekly-schedule.entity';
import { EnrollmentEntity } from './enrollment/enrollment.entity';
import { StudentStatusHistoryEntity } from './student-status-history/student-status-history.entity';
import { ScheduleEntity } from './schedule/schedule.entity';
import { AttendanceRecordEntity } from './attendance-record/attendance-record.entity';
import { HomeworkEntity } from './homework/homework.entity';
import { HomeworkSubmissionEntity } from './homework-submission/homework-submission.entity';
import { ScoreEntity } from './score/score.entity';
import { StudentCertificateEntity } from './student-certificate/student-certificate.entity';
import { DocumentEntity } from './document/document.entity';
import { ClassDocumentEntity } from './class-document/class-document.entity';
import { FinanceTransactionEntity } from './finance-transaction/finance-transaction.entity';
import { PaymentEntity } from './payment/payment.entity';
import { ReceiptEntity } from './receipt/receipt.entity';
import { RefundEntity } from './refund/refund.entity';
import { DebtScheduleEntity } from './debt-schedule/debt-schedule.entity';
import { PromotionEntity } from './promotion/promotion.entity';
import { VoucherEntity } from './voucher/voucher.entity';
import { ScholarshipEntity } from './scholarship/scholarship.entity';
import { TransactionPromotionEntity } from './transaction-promotion/transaction-promotion.entity';
import { TransactionVoucherEntity } from './transaction-voucher/transaction-voucher.entity';
import { TransactionScholarshipEntity } from './transaction-scholarship/transaction-scholarship.entity';
import { ManualDiscountEntity } from './manual-discount/manual-discount.entity';
import { QrPaymentEntity } from './qr-payment/qr-payment.entity';
import { UserAccountEntity } from './user-account/user-account.entity';
import { AuthSessionEntity } from './auth-session/auth-session.entity';
import { RoleEntity } from './role/role.entity';
import { PermissionEntity } from './permission/permission.entity';
import { UserRoleEntity } from './user-role/user-role.entity';
import { RolePermissionEntity } from './role-permission/role-permission.entity';
import { NotificationEntity } from './notification/notification.entity';
import { MessageJobEntity } from './message-job/message-job.entity';
import { MessageChannelEntity } from './message-channel/message-channel.entity';
import { MessageRecipientEntity } from './message-recipient/message-recipient.entity';
import { FileObjectEntity } from './file-object/file-object.entity';
import { WorkAttendanceCheckEntity } from './work-shifts/work-attendance-check.entity';
import { AuditLogEntity } from './audit-log/audit-log.entity';
import { ClassroomParticipantPermissionEntity } from './live-classroom/classroom-participant-permission.entity';
import { ClassroomLiveStateEntity } from './live-classroom/classroom-live-state.entity';
import { LiveKitParticipantSessionEntity } from './livekit/livekit-participant-session.entity';
import { LiveKitRecordingEntity } from './livekit/livekit-recording.entity';
import { LiveKitSessionEntity } from './livekit/livekit-session.entity';

import { OnlineSessionParticipantEntity } from './livekit/online-session-participant.entity';
import { LiveKitWebhookEventEntity } from './livekit/livekit-webhook-event.entity';

export const CRM_ENTITIES = [
  HomeworkLessonEntity,
  HomeworkLearnerEntity,
  HomeworkAnswerEntity,
  ShiftReportTemplateEntity,
  ShiftReportEntity,
  ShiftReportRevisionEntity,
  LibraryLessonEntity,
  LibraryAssetEntity,
  WorkspaceRecordEntity,
  PortalRecordEntity,
  BranchEntity,
  RoomEntity,
  CourseEntity,
  DepartmentEntity,
  PositionEntity,
  SpecialtyEntity,
  StaffEntity,
  StaffCertificateEntity,
  StudentEntity,
  StudentGuardianEntity,
  CandidateAppointmentEntity,
  ClassEntity,
  ClassRoomEntity,
  ClassStaffEntity,
  ClassWeeklyScheduleEntity,
  EnrollmentEntity,
  StudentStatusHistoryEntity,
  ScheduleEntity,
  AttendanceRecordEntity,
  HomeworkEntity,
  HomeworkSubmissionEntity,
  ScoreEntity,
  StudentCertificateEntity,
  DocumentEntity,
  ClassDocumentEntity,
  FinanceTransactionEntity,
  PaymentEntity,
  ReceiptEntity,
  RefundEntity,
  DebtScheduleEntity,
  PromotionEntity,
  VoucherEntity,
  ScholarshipEntity,
  TransactionPromotionEntity,
  TransactionVoucherEntity,
  TransactionScholarshipEntity,
  ManualDiscountEntity,
  QrPaymentEntity,
  UserAccountEntity,
  AuthSessionEntity,
  RoleEntity,
  PermissionEntity,
  UserRoleEntity,
  RolePermissionEntity,
  NotificationEntity,
  MessageJobEntity,
  MessageChannelEntity,
  MessageRecipientEntity,
  FileObjectEntity,
  WorkAttendanceCheckEntity,
  AuditLogEntity,
  ClassroomParticipantPermissionEntity,
  ClassroomLiveStateEntity,
  LiveKitSessionEntity,
  LiveKitParticipantSessionEntity,
  LiveKitRecordingEntity,
  OnlineSessionParticipantEntity,
  LiveKitWebhookEventEntity,
];

export const CRM_ENTITY_MAP = {
  branch: BranchEntity,
  room: RoomEntity,
  course: CourseEntity,
  department: DepartmentEntity,
  position: PositionEntity,
  specialty: SpecialtyEntity,
  staff: StaffEntity,
  staffCertificate: StaffCertificateEntity,
  student: StudentEntity,
  studentGuardian: StudentGuardianEntity,
  candidateAppointment: CandidateAppointmentEntity,
  class: ClassEntity,
  classRoom: ClassRoomEntity,
  classStaff: ClassStaffEntity,
  classWeeklySchedule: ClassWeeklyScheduleEntity,
  enrollment: EnrollmentEntity,
  studentStatusHistory: StudentStatusHistoryEntity,
  schedule: ScheduleEntity,
  attendanceRecord: AttendanceRecordEntity,
  homework: HomeworkEntity,
  homeworkSubmission: HomeworkSubmissionEntity,
  score: ScoreEntity,
  studentCertificate: StudentCertificateEntity,
  document: DocumentEntity,
  classDocument: ClassDocumentEntity,
  financeTransaction: FinanceTransactionEntity,
  payment: PaymentEntity,
  receipt: ReceiptEntity,
  refund: RefundEntity,
  debtSchedule: DebtScheduleEntity,
  promotion: PromotionEntity,
  voucher: VoucherEntity,
  scholarship: ScholarshipEntity,
  transactionPromotion: TransactionPromotionEntity,
  transactionVoucher: TransactionVoucherEntity,
  transactionScholarship: TransactionScholarshipEntity,
  manualDiscount: ManualDiscountEntity,
  qrPayment: QrPaymentEntity,
  userAccount: UserAccountEntity,
  authSession: AuthSessionEntity,
  role: RoleEntity,
  permission: PermissionEntity,
  userRole: UserRoleEntity,
  rolePermission: RolePermissionEntity,
  notification: NotificationEntity,
  messageJob: MessageJobEntity,
  messageChannel: MessageChannelEntity,
  messageRecipient: MessageRecipientEntity,
  fileObject: FileObjectEntity,
  workAttendanceCheck: WorkAttendanceCheckEntity,
  auditLog: AuditLogEntity,
  classroomParticipantPermission: ClassroomParticipantPermissionEntity,
  classroomLiveState: ClassroomLiveStateEntity,
  livekitSession: LiveKitSessionEntity,
  livekitParticipantSession: LiveKitParticipantSessionEntity,
  livekitRecording: LiveKitRecordingEntity,
  onlineSessionParticipant: OnlineSessionParticipantEntity,
  livekitWebhookEvent: LiveKitWebhookEventEntity,
} as const;
