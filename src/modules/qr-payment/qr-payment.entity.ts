import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { FinanceTransactionEntity } from '../finance-transaction/finance-transaction.entity';
import { QrPaymentStatus } from './qr-payment.enum';

@Entity('qr_payment')
export class QrPaymentEntity extends BranchScopedEntity {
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

  @Column({ name: 'qr_content', type: 'text' })
  qrContent!: string;

  @Column({ name: 'status', type: 'varchar' })
  status!: QrPaymentStatus;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt!: Date;

  @Column({ name: 'external_reference', type: 'varchar', nullable: true })
  externalReference?: string | null;
}
