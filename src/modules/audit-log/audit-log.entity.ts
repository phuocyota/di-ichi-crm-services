import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { UserAccountEntity } from '../user-account/user-account.entity';

@Entity('audit_log')
export class AuditLogEntity extends BranchScopedEntity {
  @Column({ name: 'actor_user_id', type: 'uuid', nullable: true })
  actorUserId?: string | null;

  @ManyToOne(() => UserAccountEntity, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'actor_user_id' })
  actorUser?: UserAccountEntity | null;

  @Column({ name: 'entity_type', type: 'varchar' })
  entityType!: string;

  @Column({ name: 'entity_id', type: 'uuid' })
  entityId!: string;

  @Column({ name: 'action', type: 'varchar' })
  action!: string;

  @Column({ name: 'before_data', type: 'jsonb', nullable: true })
  beforeData?: Record<string, unknown> | null;

  @Column({ name: 'after_data', type: 'jsonb', nullable: true })
  afterData?: Record<string, unknown> | null;

  @Column({ name: 'note', type: 'text', nullable: true })
  note?: string | null;
}
