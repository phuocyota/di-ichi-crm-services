import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { ClassEntity } from '../class/class.entity';
import { StaffEntity } from '../staff/staff.entity';
import { RoomEntity } from '../room/room.entity';
import { BranchEntity } from '../branch/branch.entity';
import { ScheduleStatus } from './schedule.enum';
import { UserAccountEntity } from '../user-account/user-account.entity';

@Entity('schedule')
@Index('idx_schedule_0', ['teacherId', 'startAt', 'endAt'])
@Index('idx_schedule_1', ['roomId', 'startAt', 'endAt'])
export class ScheduleEntity extends BranchScopedEntity {
  @Column({ name: 'class_id', type: 'uuid' })
  classId!: string;

  @ManyToOne(() => ClassEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'class_id' })
  class!: ClassEntity;

  @Column({ name: 'teacher_id', type: 'uuid' })
  teacherId!: string;

  @ManyToOne(() => StaffEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'teacher_id' })
  teacher!: StaffEntity;

  @Column({ name: 'room_id', type: 'uuid', nullable: true })
  roomId?: string | null;

  @ManyToOne(() => RoomEntity, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'room_id' })
  room?: RoomEntity | null;

  @Column({ name: 'branch_id', type: 'uuid' })
  branchId!: string;

  @ManyToOne(() => BranchEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'branch_id' })
  branch!: BranchEntity;

  @Column({ name: 'start_at', type: 'timestamptz' })
  startAt!: Date;

  @Column({ name: 'end_at', type: 'timestamptz' })
  endAt!: Date;

  @Column({
    name: 'status',
    type: 'enum',
    enum: ScheduleStatus,
    enumName: 'schedule_status_enum',
  })
  status!: ScheduleStatus;

  @Column({ name: 'lesson_note', type: 'text', nullable: true })
  lessonNote?: string | null;

  @Column({ name: 'teacher_note', type: 'text', nullable: true })
  teacherNote?: string | null;

  @Column({ name: 'parent_schedule_id', type: 'uuid', nullable: true })
  parentScheduleId?: string | null;

  @ManyToOne(() => ScheduleEntity, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'parent_schedule_id' })
  parentSchedule?: ScheduleEntity | null;

  @Column({ name: 'cancelled_at', type: 'timestamptz', nullable: true })
  cancelledAt?: Date | null;

  @Column({ name: 'teacher_confirmed_at', type: 'timestamptz', nullable: true })
  teacherConfirmedAt?: Date | null;

  @Column({ name: 'teacher_confirmed_by', type: 'uuid', nullable: true })
  teacherConfirmedBy?: string | null;

  @ManyToOne(() => UserAccountEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'teacher_confirmed_by' })
  teacherConfirmer?: UserAccountEntity | null;

  @Column({
    name: 'livekit_room_created_at',
    type: 'timestamptz',
    nullable: true,
  })
  livekitRoomCreatedAt?: Date | null;
}
