import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { FinanceTransactionEntity } from '../finance-transaction/finance-transaction.entity';
import { StaffEntity } from '../staff/staff.entity';
import { PaymentStatus } from './payment.enum';

@Entity('payment')
export class PaymentEntity extends BranchScopedEntity {
  @Column({ name: 'transaction_id', type: 'uuid' })
  transactionId!: string;

  @ManyToOne(() => FinanceTransactionEntity, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'transaction_id' })
  transaction!: FinanceTransactionEntity;

  @Column({ name: 'amount', type: 'bigint' })
  amount!: number;

  @Column({ name: 'method', type: 'varchar' })
  method!: string;

  @Column({ name: 'paid_at', type: 'date' })
  paidAt!: string;

  @Column({ name: 'external_reference', type: 'varchar', nullable: true })
  externalReference?: string | null;

  @Column({ name: 'status', type: 'varchar' })
  status!: PaymentStatus;

  @Column({ name: 'collector_id', type: 'uuid', nullable: true })
  collectorId?: string | null;

  @ManyToOne(() => StaffEntity, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'collector_id' })
  collector?: StaffEntity | null;

  @Column({ name: 'note', type: 'text', nullable: true })
  note?: string | null;
}
