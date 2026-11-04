import { Column, Entity, Unique, JoinColumn, ManyToOne } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { PaymentEntity } from '../payment/payment.entity';
import { FinanceTransactionEntity } from '../finance-transaction/finance-transaction.entity';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { ReceiptStatus } from './receipt.enum';

@Entity('receipt')
@Unique('uq_receipt_0', ['paymentId'])
export class ReceiptEntity extends BranchScopedEntity {
  @Column({ name: 'code', type: 'varchar', unique: true })
  code!: string;

  @Column({ name: 'payment_id', type: 'uuid' })
  paymentId!: string;

  @ManyToOne(() => PaymentEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'payment_id' })
  payment!: PaymentEntity;

  @Column({ name: 'transaction_id', type: 'uuid' })
  transactionId!: string;

  @ManyToOne(() => FinanceTransactionEntity, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'transaction_id' })
  transaction!: FinanceTransactionEntity;

  @Column({ name: 'status', type: 'varchar' })
  status!: ReceiptStatus;

  @Column({ name: 'issued_at', type: 'timestamptz' })
  issuedAt!: Date;

  @Column({ name: 'issued_by', type: 'uuid' })
  issuedBy!: string;

  @ManyToOne(() => UserAccountEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'issued_by' })
  issuedByRelation!: UserAccountEntity;

  @Column({ name: 'cancelled_at', type: 'timestamptz', nullable: true })
  cancelledAt?: Date | null;

  @Column({ name: 'cancelled_by', type: 'uuid', nullable: true })
  cancelledBy?: string | null;

  @ManyToOne(() => UserAccountEntity, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'cancelled_by' })
  cancelledByRelation?: UserAccountEntity | null;

  @Column({ name: 'cancel_reason', type: 'text', nullable: true })
  cancelReason?: string | null;
}
