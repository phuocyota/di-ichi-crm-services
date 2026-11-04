import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { FinanceTransactionEntity } from '../finance-transaction/finance-transaction.entity';
import { UserAccountEntity } from '../user-account/user-account.entity';

@Entity('manual_discount')
export class ManualDiscountEntity extends BranchScopedEntity {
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

  @Column({ name: 'reason', type: 'text' })
  reason!: string;

  @Column({ name: 'approved_by', type: 'uuid' })
  approvedBy!: string;

  @ManyToOne(() => UserAccountEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'approved_by' })
  approvedByRelation!: UserAccountEntity;
}
