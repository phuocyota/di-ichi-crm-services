import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { ScheduleEntity } from '../schedule/schedule.entity';
import { LiveKitSessionStatus } from './livekit.enum';

@Entity('livekit_session')
@Unique('uq_livekit_session_schedule', ['scheduleId'])
@Unique('uq_livekit_session_room_name', ['roomName'])
@Unique('uq_livekit_session_room_sid', ['livekitRoomSid'])
@Index('idx_livekit_session_status_started', ['status', 'startedAt'])
export class LiveKitSessionEntity extends BranchScopedEntity {
  @Column({ name: 'schedule_id', type: 'uuid' })
  scheduleId!: string;

  @ManyToOne(() => ScheduleEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'schedule_id' })
  schedule!: ScheduleEntity;

  @Column({ name: 'room_name', type: 'varchar', length: 255 })
  roomName!: string;

  @Column({ name: 'livekit_room_sid', type: 'varchar', nullable: true })
  livekitRoomSid?: string | null;

  @Column({
    name: 'status',
    type: 'enum',
    enum: LiveKitSessionStatus,
    enumName: 'livekit_session_status_enum',
    default: LiveKitSessionStatus.CREATED,
  })
  status!: LiveKitSessionStatus;

  @Column({ name: 'started_at', type: 'timestamptz', nullable: true })
  startedAt?: Date | null;

  @Column({ name: 'ended_at', type: 'timestamptz', nullable: true })
  endedAt?: Date | null;

  @Column({ name: 'metadata', type: 'jsonb', nullable: true })
  metadata?: Record<string, unknown> | null;
}
