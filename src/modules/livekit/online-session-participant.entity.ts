import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { LiveKitSessionEntity } from './livekit-session.entity';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { StudentEntity } from '../student/student.entity';
import { EnrollmentEntity } from '../enrollment/enrollment.entity';

@Entity('online_session_participant')
@Unique('uq_online_participant_session_user', ['livekitSessionId', 'userId'])
@Index('idx_online_participant_admission', [
  'livekitSessionId',
  'admissionStatus',
])
@Index('idx_online_participant_history', ['studentId', 'computedAt'])
export class OnlineSessionParticipantEntity extends BranchScopedEntity {
  @Column({ name: 'livekit_session_id', type: 'uuid' })
  livekitSessionId!: string;
  @ManyToOne(() => LiveKitSessionEntity, {
    onDelete: 'CASCADE',
    nullable: false,
  })
  @JoinColumn({ name: 'livekit_session_id' })
  livekitSession!: LiveKitSessionEntity;
  @Column({ name: 'user_id', type: 'uuid' }) userId!: string;
  @ManyToOne(() => UserAccountEntity, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'user_id' })
  user!: UserAccountEntity;
  @Column({ name: 'student_id', type: 'uuid', nullable: true }) studentId?:
    string | null;
  @ManyToOne(() => StudentEntity, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'student_id' })
  student?: StudentEntity | null;
  @Column({ name: 'enrollment_id', type: 'uuid', nullable: true })
  enrollmentId?: string | null;
  @ManyToOne(() => EnrollmentEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'enrollment_id' })
  enrollment?: EnrollmentEntity | null;
  @Column({ type: 'varchar' }) role!: 'teacher' | 'student';
  @Column({ name: 'admission_status', type: 'varchar', default: 'admitted' })
  admissionStatus!: 'admitted' | 'waiting' | 'denied' | 'removed';
  @Column({ name: 'admission_decided_at', type: 'timestamptz', nullable: true })
  admissionDecidedAt?: Date | null;
  @Column({ name: 'admission_decided_by', type: 'uuid', nullable: true })
  admissionDecidedBy?: string | null;
  @ManyToOne(() => UserAccountEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({
    name: 'admission_decided_by',
    foreignKeyConstraintName: 'fk_online_participant_decided_by',
  })
  admissionDecidedByUser?: UserAccountEntity | null;
  @Column({ name: 'first_joined_at', type: 'timestamptz', nullable: true })
  firstJoinedAt?: Date | null;
  @Column({ name: 'last_left_at', type: 'timestamptz', nullable: true })
  lastLeftAt?: Date | null;
  @Column({ name: 'present_seconds', type: 'integer', default: 0 })
  presentSeconds!: number;
  @Column({ name: 'connection_count', type: 'integer', default: 0 })
  connectionCount!: number;
  @Column({ name: 'late_seconds', type: 'integer', default: 0 })
  lateSeconds!: number;
  @Column({ name: 'computed_status', type: 'varchar', nullable: true })
  computedStatus?: 'present' | 'late' | 'absent' | null;
  @Column({ name: 'computed_at', type: 'timestamptz', nullable: true })
  computedAt?: Date | null;
}
