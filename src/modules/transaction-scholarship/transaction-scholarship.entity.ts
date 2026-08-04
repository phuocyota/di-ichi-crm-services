import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from 'src/common/sql/base.entity';
import { FinanceTransactionEntity } from '../finance-transaction/finance-transaction.entity';
import { ScholarshipEntity } from '../scholarship/scholarship.entity';

@Entity('transaction_scholarship')
export class TransactionScholarshipEntity extends BaseEntity {
  @Column({ name: 'transaction_id', type: 'uuid' })
  transactionId!: string;

  @ManyToOne(() => FinanceTransactionEntity, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'transaction_id' })
  transaction!: FinanceTransactionEntity;

  @Column({ name: 'scholarship_id', type: 'uuid' })
  scholarshipId!: string;

  @ManyToOne(() => ScholarshipEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'scholarship_id' })
  scholarship!: ScholarshipEntity;

  @Column({ name: 'applied_amount', type: 'bigint' })
  appliedAmount!: number;
}
