import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { FinanceTransactionEntity } from '../finance-transaction/finance-transaction.entity';
import { PaymentEntity } from '../payment/payment.entity';

@Entity('refund')
export class RefundEntity extends BranchScopedEntity {
  @Column({ name: 'transaction_id', type: 'uuid' })
  transactionId!: string;

  @ManyToOne(() => FinanceTransactionEntity, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'transaction_id' })
  transaction!: FinanceTransactionEntity;

  @Column({ name: 'payment_id', type: 'uuid', nullable: true })
  paymentId?: string | null;

  @ManyToOne(() => PaymentEntity, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'payment_id' })
  payment?: PaymentEntity | null;

  @Column({ name: 'amount', type: 'bigint' })
  amount!: number;

  @Column({ name: 'method', type: 'varchar' })
  method!: string;

  @Column({ name: 'reason', type: 'text' })
  reason!: string;

  @Column({ name: 'status', type: 'varchar' })
  status!: string;
}
