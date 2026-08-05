import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from 'src/common/sql/base.entity';
import { FinanceTransactionEntity } from '../finance-transaction/finance-transaction.entity';
import { DebtScheduleStatus } from './debt-schedule.enum';

@Entity('debt_schedule')
export class DebtScheduleEntity extends BaseEntity {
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
