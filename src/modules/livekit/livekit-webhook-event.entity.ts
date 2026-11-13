import { Column, Entity, Index, Unique } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';

@Entity('livekit_webhook_event')
@Unique('uq_livekit_webhook_event_id', ['eventId'])
@Index('idx_livekit_webhook_room_time', ['roomName', 'eventCreatedAt'])
@Index('idx_livekit_webhook_received', ['receivedAt'])
export class LiveKitWebhookEventEntity extends BranchScopedEntity {
  @Column({ name: 'event_id', type: 'varchar' }) eventId!: string;
  @Column({ name: 'event_type', type: 'varchar' }) eventType!: string;
  @Column({ name: 'room_name', type: 'varchar', nullable: true }) roomName?:
    string | null;
  @Column({ name: 'room_sid', type: 'varchar', nullable: true }) roomSid?:
    string | null;
  @Column({ name: 'participant_sid', type: 'varchar', nullable: true })
  participantSid?: string | null;
  @Column({ name: 'event_created_at', type: 'timestamptz' })
  eventCreatedAt!: Date;
  @Column({ name: 'received_at', type: 'timestamptz', default: () => 'now()' })
  receivedAt!: Date;
  @Column({ name: 'processed_at', type: 'timestamptz', nullable: true })
  processedAt?: Date | null;
  @Column({ type: 'jsonb', default: {} }) payload!: Record<string, unknown>;
}
