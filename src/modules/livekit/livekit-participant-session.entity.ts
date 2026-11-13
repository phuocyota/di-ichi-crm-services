import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { LiveKitSessionEntity } from './livekit-session.entity';

@Entity('livekit_participant_session')
@Index('idx_livekit_participant_session_identity', [
  'livekitSessionId',
  'identity',
  'joinedAt',
])
@Index('idx_livekit_participant_session_user', ['userId', 'joinedAt'])
@Unique('uq_livekit_participant_sid', ['livekitParticipantSid'])
export class LiveKitParticipantSessionEntity extends BranchScopedEntity {
  @Column({ name: 'livekit_session_id', type: 'uuid' })
  livekitSessionId!: string;

  @ManyToOne(() => LiveKitSessionEntity, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'livekit_session_id' })
  livekitSession!: LiveKitSessionEntity;

  @Column({ name: 'user_id', type: 'uuid', nullable: true })
  userId?: string | null;

  @ManyToOne(() => UserAccountEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'user_id' })
  user?: UserAccountEntity | null;

  @Column({ name: 'livekit_participant_sid', type: 'varchar', nullable: true })
  livekitParticipantSid?: string | null;

  @Column({ name: 'identity', type: 'varchar', length: 255 })
  identity!: string;

  @Column({ name: 'joined_at', type: 'timestamptz' })
  joinedAt!: Date;

  @Column({ name: 'left_at', type: 'timestamptz', nullable: true })
  leftAt?: Date | null;

  @Column({ name: 'duration_seconds', type: 'integer', nullable: true })
  durationSeconds?: number | null;

  @Column({ name: 'livekit_room_sid', type: 'varchar', nullable: true })
  livekitRoomSid?: string | null;
  @Column({ name: 'close_source', type: 'varchar', nullable: true })
  closeSource?: string | null;

  @Column({ name: 'disconnect_reason', type: 'varchar', nullable: true })
  disconnectReason?: string | null;
}
