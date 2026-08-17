import { BranchModule } from './branch/branch.module';
import { RoomModule } from './room/room.module';
import { CourseModule } from './course/course.module';
import { DepartmentModule } from './department/department.module';
import { PositionModule } from './position/position.module';
import { SpecialtyModule } from './specialty/specialty.module';
import { StaffModule } from './staff/staff.module';
import { StaffCertificateModule } from './staff-certificate/staff-certificate.module';
import { StudentModule } from './student/student.module';
import { StudentGuardianModule } from './student-guardian/student-guardian.module';
import { CandidateAppointmentModule } from './candidate-appointment/candidate-appointment.module';
import { ClassModule } from './class/class.module';
import { ClassRoomModule } from './class-room/class-room.module';
import { ClassStaffModule } from './class-staff/class-staff.module';
import { ClassWeeklyScheduleModule } from './class-weekly-schedule/class-weekly-schedule.module';
import { EnrollmentModule } from './enrollment/enrollment.module';
import { StudentStatusHistoryModule } from './student-status-history/student-status-history.module';
import { ScheduleModule } from './schedule/schedule.module';
import { AttendanceRecordModule } from './attendance-record/attendance-record.module';
import { HomeworkModule } from './homework/homework.module';
import { HomeworkSubmissionModule } from './homework-submission/homework-submission.module';
import { ScoreModule } from './score/score.module';
import { StudentCertificateModule } from './student-certificate/student-certificate.module';
import { DocumentModule } from './document/document.module';
import { ClassDocumentModule } from './class-document/class-document.module';
import { FinanceTransactionModule } from './finance-transaction/finance-transaction.module';
import { PaymentModule } from './payment/payment.module';
import { ReceiptModule } from './receipt/receipt.module';
import { RefundModule } from './refund/refund.module';
import { DebtScheduleModule } from './debt-schedule/debt-schedule.module';
import { PromotionModule } from './promotion/promotion.module';
import { VoucherModule } from './voucher/voucher.module';
import { ScholarshipModule } from './scholarship/scholarship.module';
import { TransactionPromotionModule } from './transaction-promotion/transaction-promotion.module';
import { TransactionVoucherModule } from './transaction-voucher/transaction-voucher.module';
import { TransactionScholarshipModule } from './transaction-scholarship/transaction-scholarship.module';
import { ManualDiscountModule } from './manual-discount/manual-discount.module';
import { QrPaymentModule } from './qr-payment/qr-payment.module';
import { UserAccountModule } from './user-account/user-account.module';
import { AuthSessionModule } from './auth-session/auth-session.module';
import { RoleModule } from './role/role.module';
import { PermissionModule } from './permission/permission.module';
import { UserRoleModule } from './user-role/user-role.module';
import { RolePermissionModule } from './role-permission/role-permission.module';
import { NotificationModule } from './notification/notification.module';
import { MessageJobModule } from './message-job/message-job.module';
import { MessageChannelModule } from './message-channel/message-channel.module';
import { MessageRecipientModule } from './message-recipient/message-recipient.module';
import { FileObjectModule } from './file-object/file-object.module';
import { AuditLogModule } from './audit-log/audit-log.module';

export const CRM_MODULES = [
  BranchModule,
  RoomModule,
  CourseModule,
  DepartmentModule,
  PositionModule,
  SpecialtyModule,
  StaffModule,
  StaffCertificateModule,
  StudentModule,
  StudentGuardianModule,
  CandidateAppointmentModule,
  ClassModule,
  ClassRoomModule,
  ClassStaffModule,
  ClassWeeklyScheduleModule,
  EnrollmentModule,
  StudentStatusHistoryModule,
  ScheduleModule,
  AttendanceRecordModule,
  HomeworkModule,
  HomeworkSubmissionModule,
  ScoreModule,
  StudentCertificateModule,
  DocumentModule,
  ClassDocumentModule,
  FinanceTransactionModule,
  PaymentModule,
  ReceiptModule,
  RefundModule,
  DebtScheduleModule,
  PromotionModule,
  VoucherModule,
  ScholarshipModule,
  TransactionPromotionModule,
  TransactionVoucherModule,
  TransactionScholarshipModule,
  ManualDiscountModule,
  QrPaymentModule,
  UserAccountModule,
  AuthSessionModule,
  RoleModule,
  PermissionModule,
  UserRoleModule,
  RolePermissionModule,
  NotificationModule,
  MessageJobModule,
  MessageChannelModule,
  MessageRecipientModule,
  FileObjectModule,
  AuditLogModule,
];
