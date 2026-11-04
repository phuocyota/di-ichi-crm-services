import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { FileObjectEntity } from '../file-object/file-object.entity';
import { LiveKitRecordingStatus } from './livekit.enum';
import { LiveKitSessionEntity } from './livekit-session.entity';

@Entity('livekit_recording')
@Unique('uq_livekit_recording_egress', ['egressId'])
@Index('idx_livekit_recording_session_status', ['livekitSessionId', 'status'])
export class LiveKitRecordingEntity extends BranchScopedEntity {
  @Column({ name: 'livekit_session_id', type: 'uuid' })
  livekitSessionId!: string;

  @ManyToOne(() => LiveKitSessionEntity, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'livekit_session_id' })
  livekitSession!: LiveKitSessionEntity;

  @Column({ name: 'egress_id', type: 'varchar', length: 255 })
  egressId!: string;

  @Column({
    name: 'status',
    type: 'enum',
    enum: LiveKitRecordingStatus,
    enumName: 'livekit_recording_status_enum',
    default: LiveKitRecordingStatus.STARTING,
  })
  status!: LiveKitRecordingStatus;

  @Column({ name: 'file_object_id', type: 'uuid', nullable: true })
  fileObjectId?: string | null;

  @ManyToOne(() => FileObjectEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'file_object_id' })
  fileObject?: FileObjectEntity | null;

  @Column({ name: 'output_url', type: 'text', nullable: true })
  outputUrl?: string | null;

  @Column({ name: 'started_at', type: 'timestamptz', nullable: true })
  startedAt?: Date | null;

  @Column({ name: 'ended_at', type: 'timestamptz', nullable: true })
  endedAt?: Date | null;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage?: string | null;
}
