import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { UserAccountEntity } from '../user-account/user-account.entity';

@Entity('auth_session')
export class AuthSessionEntity extends BranchScopedEntity {
  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @ManyToOne(() => UserAccountEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: UserAccountEntity;

  @Column({ name: 'refresh_token_hash', type: 'varchar', select: false })
  refreshTokenHash!: string;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt!: Date;

  @Column({ name: 'revoked_at', type: 'timestamptz', nullable: true })
  revokedAt?: Date | null;

  @Column({ name: 'ip_address', type: 'varchar', nullable: true })
  ipAddress?: string | null;

  @Column({ name: 'user_agent', type: 'text', nullable: true })
  userAgent?: string | null;
}
