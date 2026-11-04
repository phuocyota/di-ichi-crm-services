import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { UserAccountEntity } from '../user-account/user-account.entity';

@Entity('notification')
@Index('idx_notification_0', ['userId', 'readAt', 'createdAt'])
export class NotificationEntity extends BranchScopedEntity {
  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @ManyToOne(() => UserAccountEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: UserAccountEntity;

  @Column({ name: 'type', type: 'varchar' })
  type!: string;

  @Column({ name: 'title', type: 'varchar' })
  title!: string;

  @Column({ name: 'content', type: 'text' })
  content!: string;

  @Column({ name: 'target_path', type: 'text', nullable: true })
  targetPath?: string | null;

  @Column({ name: 'read_at', type: 'timestamptz', nullable: true })
  readAt?: Date | null;
}
