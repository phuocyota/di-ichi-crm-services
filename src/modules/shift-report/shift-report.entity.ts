import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { StaffEntity } from '../staff/staff.entity';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { DepartmentEntity } from '../department/department.entity';
import { ShiftReportBaseEntity } from './shift-report-base.entity';
import { ShiftReportTemplateEntity } from './shift-report-template.entity';
import { ShiftReportStatus } from './shift-report.enum';

@Entity('shift_report')
@Unique('uq_shift_report_staff_date_shift', [
  'scopeBranchId',
  'ownerStaffId',
  'workDate',
  'shiftCode',
])
@Index('idx_shift_report_owner_date', [
  'scopeBranchId',
  'ownerStaffId',
  'workDate',
  'id',
])
@Index('idx_shift_report_department_date', [
  'scopeBranchId',
  'departmentId',
  'workDate',
  'id',
])
@Index(
  'idx_shift_report_review_queue',
  ['scopeBranchId', 'departmentId', 'workDate', 'id'],
  {
    where: "status = 'submitted'",
  },
)
@Index('idx_shift_report_branch_scope', ['scopeBranchId'])
export class ShiftReportEntity extends ShiftReportBaseEntity {
  @Column({ name: 'owner_staff_id', type: 'uuid' }) ownerStaffId!: string;
  @ManyToOne(() => StaffEntity, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'owner_staff_id' })
  ownerStaff!: StaffEntity;
  @Column({ name: 'owner_user_id', type: 'uuid' }) ownerUserId!: string;
  @ManyToOne(() => UserAccountEntity, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'owner_user_id' })
  ownerUser!: UserAccountEntity;
  @Column({ name: 'department_id', type: 'uuid' }) departmentId!: string;
  @ManyToOne(() => DepartmentEntity, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'department_id' })
  department!: DepartmentEntity;
  @Column({ name: 'template_id', type: 'uuid' }) templateId!: string;
  @ManyToOne(() => ShiftReportTemplateEntity, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'template_id' })
  template!: ShiftReportTemplateEntity;
  @Column({ name: 'work_date', type: 'date' }) workDate!: string;
  @Column({ name: 'shift_code', type: 'varchar', length: 32 })
  shiftCode!: string;
  @Column({ type: 'varchar', length: 64 }) timezone!: string;
  @Column({ name: 'period_start_at', type: 'timestamptz' })
  periodStartAt!: Date;
  @Column({ name: 'period_end_at', type: 'timestamptz' }) periodEndAt!: Date;
  @Column({ type: 'varchar', length: 24, default: ShiftReportStatus.DRAFT })
  status!: ShiftReportStatus;
  @Column({ type: 'integer', default: 1 }) version!: number;
  @Column({ name: 'submission_no', type: 'integer', default: 0 })
  submissionNo!: number;
  @Column({ name: 'last_submitted_at', type: 'timestamptz', nullable: true })
  lastSubmittedAt!: Date | null;
  @Column({ name: 'context_snapshot', type: 'jsonb' })
  contextSnapshot!: Record<string, unknown>;
  @Column({ name: 'draft_payload', type: 'jsonb' })
  draftPayload!: Record<string, unknown>;
}
