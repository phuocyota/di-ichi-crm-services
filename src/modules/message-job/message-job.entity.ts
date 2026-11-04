import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { MessageJobStatus } from './message-job.enum';

@Entity('message_job')
export class MessageJobEntity extends BranchScopedEntity {
  @ManyToOne(() => UserAccountEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'created_by' })
  createdByUser!: UserAccountEntity;

  @Column({ name: 'audience', type: 'varchar' })
  audience!: string;

  @Column({ name: 'title', type: 'varchar' })
  title!: string;

  @Column({ name: 'content', type: 'text' })
  content!: string;

  @Column({ name: 'status', type: 'varchar' })
  status!: MessageJobStatus;

  @Column({ name: 'recipient_count', type: 'integer', default: 0 })
  recipientCount!: number;
}
