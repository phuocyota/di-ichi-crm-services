import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { ShiftReportBaseEntity } from './shift-report-base.entity';
import { ShiftReportEntity } from './shift-report.entity';
import { ShiftReportReviewStatus } from './shift-report.enum';

@Entity('shift_report_revision')
@Unique('uq_shift_report_revision_number', ['reportId', 'revisionNo'])
@Unique('uq_shift_report_submit_request', ['reportId', 'submitRequestId'])
@Index('uq_shift_report_review_request', ['reportId', 'reviewRequestId'], {
  unique: true,
  where: 'review_request_id IS NOT NULL',
})
@Index('idx_shift_report_revision_history', [
  'scopeBranchId',
  'reportId',
  'revisionNo',
])
@Index('idx_shift_report_revision_branch_scope', ['scopeBranchId'])
export class ShiftReportRevisionEntity extends ShiftReportBaseEntity {
  @Column({ name: 'report_id', type: 'uuid' }) reportId!: string;
  @ManyToOne(() => ShiftReportEntity, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'report_id' })
  report!: ShiftReportEntity;
  @Column({ name: 'revision_no', type: 'integer' }) revisionNo!: number;
  @Column({ name: 'submitted_from_version', type: 'integer' })
  submittedFromVersion!: number;
  @Column({ name: 'submit_request_id', type: 'uuid' }) submitRequestId!: string;
  @Column({ name: 'submitted_by_user_id', type: 'uuid' })
  submittedByUserId!: string;
  @ManyToOne(() => UserAccountEntity, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'submitted_by_user_id' })
  submittedByUser!: UserAccountEntity;
  @Column({ name: 'submitted_at', type: 'timestamptz' }) submittedAt!: Date;
  @Column({ type: 'jsonb' }) snapshot!: Record<string, unknown>;
  @Column({ name: 'snapshot_hash', type: 'varchar', length: 64 })
  snapshotHash!: string;
  @Column({
    name: 'review_status',
    type: 'varchar',
    length: 24,
    default: ShiftReportReviewStatus.PENDING,
  })
  reviewStatus!: ShiftReportReviewStatus;
  @Column({ name: 'review_request_id', type: 'uuid', nullable: true })
  reviewRequestId!: string | null;
  @Column({ name: 'reviewer_user_id', type: 'uuid', nullable: true })
  reviewerUserId!: string | null;
  @ManyToOne(() => UserAccountEntity, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'reviewer_user_id' })
  reviewerUser!: UserAccountEntity | null;
  @Column({ name: 'reviewed_at', type: 'timestamptz', nullable: true })
  reviewedAt!: Date | null;
  @Column({ name: 'review_comment', type: 'text', nullable: true })
  reviewComment!: string | null;
  @Column({ name: 'review_assessment', type: 'jsonb', nullable: true })
  reviewAssessment!: Record<string, unknown> | null;
  @Column({ name: 'reviewer_snapshot', type: 'jsonb', nullable: true })
  reviewerSnapshot!: Record<string, unknown> | null;
  // DR-02: lưu input đã quyết định để retry không phụ thuộc trạng thái hiện tại.
  @Column({ name: 'reviewed_from_version', type: 'integer', nullable: true })
  reviewedFromVersion!: number | null;
  @Column({
    name: 'review_fingerprint',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  reviewFingerprint!: string | null;
}
