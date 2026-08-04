import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from 'src/common/sql/base.entity';
import { FinanceTransactionEntity } from '../finance-transaction/finance-transaction.entity';
import { VoucherEntity } from '../voucher/voucher.entity';

@Entity('transaction_voucher')
export class TransactionVoucherEntity extends BaseEntity {
  @Column({ name: 'transaction_id', type: 'uuid' })
  transactionId!: string;

  @ManyToOne(() => FinanceTransactionEntity, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'transaction_id' })
  transaction!: FinanceTransactionEntity;

  @Column({ name: 'voucher_id', type: 'uuid' })
  voucherId!: string;

  @ManyToOne(() => VoucherEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'voucher_id' })
  voucher!: VoucherEntity;

  @Column({ name: 'applied_amount', type: 'bigint' })
  appliedAmount!: number;
}
