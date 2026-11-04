import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { FinanceTransactionEntity } from '../finance-transaction/finance-transaction.entity';
import { DebtScheduleStatus } from './debt-schedule.enum';

@Entity('debt_schedule')
export class DebtScheduleEntity extends BranchScopedEntity {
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

  @Column({ name: 'due_date', type: 'date' })
  dueDate!: string;

  @Column({ name: 'status', type: 'varchar' })
  status!: DebtScheduleStatus;

  @Column({ name: 'note', type: 'text', nullable: true })
  note?: string | null;
}
