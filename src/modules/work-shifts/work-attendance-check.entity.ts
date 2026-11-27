import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { FileObjectEntity } from '../file-object/file-object.entity';

export const WORK_ATTENDANCE_CHECK_TYPES = ['check-in', 'check-out'] as const;
export type WorkAttendanceCheckType =
  (typeof WORK_ATTENDANCE_CHECK_TYPES)[number];

/**
 * Mỗi lần nhân viên tự check-in/check-out là một dòng (lịch sử chấm công).
 * `check_at` lúc tạo bằng `created_at`; nhân sự HRM có quyền được sửa `check_at` khi nhân viên
 * chấm đúng giờ nhưng gửi trễ, `created_at` luôn giữ giờ hệ thống thật sự nhận.
 * `scope_branch_id` là cơ sở có ca lúc chấm, không đổi khi nhân viên chuyển cơ sở.
 */
@Entity('work_attendance_check')
@Index('idx_work_attendance_check_branch_time', ['scopeBranchId', 'checkAt'])
@Index('idx_work_attendance_check_assignment', ['assignmentId'])
export class WorkAttendanceCheckEntity extends BranchScopedEntity {
  @Column({ name: 'check_at', type: 'timestamptz' })
  checkAt!: Date;

  @Column({ name: 'type', type: 'varchar' })
  type!: WorkAttendanceCheckType;

  /** Id lịch phân công trong roster JSON của cơ sở (không có bảng nên không có FK). */
  @Column({ name: 'assignment_id', type: 'uuid' })
  assignmentId!: string;

  /** Tài khoản nhân viên tự chấm công. */
  @Column({ name: 'users_id', type: 'uuid' })
  usersId!: string;

  @ManyToOne(() => UserAccountEntity, { nullable: false })
  @JoinColumn({ name: 'users_id' })
  user!: UserAccountEntity;

  /** Ảnh chụp lúc check-in (`file_object.id`); check-out không có ảnh. */
  @Column({ name: 'photo_id', type: 'uuid', nullable: true })
  photoId?: string | null;

  @ManyToOne(() => FileObjectEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'photo_id' })
  photo?: FileObjectEntity | null;

  /** Lý do nhân viên nhập khi check-in muộn / check-out sớm. */
  @Column({ name: 'reason', type: 'varchar', length: 500, nullable: true })
  reason?: string | null;

  /** Mô tả tự sinh (ví dụ "Đi muộn 12 phút"); chưa có logic sinh nên tạm để trống. */
  @Column({ name: 'description', type: 'text', nullable: true })
  description?: string | null;
}
