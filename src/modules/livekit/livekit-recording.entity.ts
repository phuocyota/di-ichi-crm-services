import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { FileObjectEntity } from '../file-object/file-object.entity';
import { LiveKitRecordingStatus } from './livekit.enum';
import { LiveKitSessionEntity } from './livekit-session.entity';

@Entity('livekit_recording')
@Unique('uq_livekit_recording_egress', ['egressId'])
@Index('idx_livekit_recording_session_status', ['livekitSessionId', 'status'])
@Index('idx_livekit_recording_schedule_created', ['scheduleId', 'createdAt'])
// Mỗi phiên chỉ một bản ghi đang chạy; migration 1795046400000 tạo index này.
@Index('uq_livekit_recording_live_session', ['livekitSessionId'], {
  unique: true,
  where: `"status" IN ('starting', 'active') AND "deleted_at" IS NULL`,
})
export class LiveKitRecordingEntity extends BranchScopedEntity {
  @Column({ name: 'livekit_session_id', type: 'uuid' })
  livekitSessionId!: string;

  @ManyToOne(() => LiveKitSessionEntity, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'livekit_session_id' })
  livekitSession!: LiveKitSessionEntity;

  @Column({ name: 'schedule_id', type: 'uuid', nullable: true })
  scheduleId?: string | null;

  /** NULL khi bản ghi vừa giữ chỗ, chưa nhận được egress từ LiveKit. */
  @Column({ name: 'egress_id', type: 'varchar', length: 255, nullable: true })
  egressId?: string | null;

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

  /** Đường dẫn tương đối trong thư mục lưu bản ghi (CLASSROOM_RECORDING_LOCAL_ROOT). */
  @Column({ name: 'file_path', type: 'text', nullable: true })
  filePath?: string | null;

  @Column({ name: 'size_bytes', type: 'bigint', nullable: true })
  sizeBytes?: string | null;

  @Column({ name: 'duration_ms', type: 'bigint', nullable: true })
  durationMs?: string | null;

  @Column({ name: 'started_by', type: 'uuid', nullable: true })
  startedBy?: string | null;

  @Column({ name: 'stopped_by', type: 'uuid', nullable: true })
  stoppedBy?: string | null;

  @Column({ name: 'stop_requested_at', type: 'timestamptz', nullable: true })
  stopRequestedAt?: Date | null;

  @Column({ name: 'started_at', type: 'timestamptz', nullable: true })
  startedAt?: Date | null;

  @Column({ name: 'ended_at', type: 'timestamptz', nullable: true })
  endedAt?: Date | null;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage?: string | null;

  @Column({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt?: Date | null;
}
