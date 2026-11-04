import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { StudentEntity } from '../student/student.entity';
import { ClassEntity } from '../class/class.entity';
import { BranchEntity } from '../branch/branch.entity';
import { StaffEntity } from '../staff/staff.entity';
import { FinanceTransactionStatus } from './finance-transaction.enum';

@Entity('finance_transaction')
@Index('idx_finance_transaction_0', ['studentId', 'status', 'dueDate'])
export class FinanceTransactionEntity extends BranchScopedEntity {
  @Column({ name: 'code', type: 'varchar', unique: true })
  code!: string;

  @Column({ name: 'student_id', type: 'uuid' })
  studentId!: string;

  @ManyToOne(() => StudentEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student!: StudentEntity;

  @Column({ name: 'class_id', type: 'uuid' })
  classId!: string;

  @ManyToOne(() => ClassEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'class_id' })
  class!: ClassEntity;

  @Column({ name: 'branch_id', type: 'uuid' })
  branchId!: string;

  @ManyToOne(() => BranchEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'branch_id' })
  branch!: BranchEntity;

  @Column({ name: 'tuition_fee', type: 'bigint' })
  tuitionFee!: number;

  @Column({ name: 'promotion_amount', type: 'bigint', default: 0 })
  promotionAmount!: number;

  @Column({ name: 'voucher_amount', type: 'bigint', default: 0 })
  voucherAmount!: number;

  @Column({ name: 'discount_amount', type: 'bigint', default: 0 })
  discountAmount!: number;

  @Column({ name: 'scholarship_amount', type: 'bigint', default: 0 })
  scholarshipAmount!: number;

  @Column({ name: 'payable_amount', type: 'bigint', default: 0 })
  payableAmount!: number;

  @Column({ name: 'paid_amount', type: 'bigint', default: 0 })
  paidAmount!: number;

  @Column({ name: 'refunded_amount', type: 'bigint', default: 0 })
  refundedAmount!: number;

  @Column({ name: 'debt_amount', type: 'bigint', default: 0 })
  debtAmount!: number;

  @Column({ name: 'status', type: 'varchar' })
  status!: FinanceTransactionStatus;

  @Column({ name: 'due_date', type: 'date' })
  dueDate!: string;

  @Column({ name: 'collector_id', type: 'uuid', nullable: true })
  collectorId?: string | null;

  @ManyToOne(() => StaffEntity, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'collector_id' })
  collector?: StaffEntity | null;

  @Column({ name: 'note', type: 'text', nullable: true })
  note?: string | null;
}
