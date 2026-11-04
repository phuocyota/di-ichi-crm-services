import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { ScheduleEntity } from '../schedule/schedule.entity';
import { StudentEntity } from '../student/student.entity';

@Entity('classroom_participant_permission')
@Unique('uq_classroom_permission_schedule_student', ['scheduleId', 'studentId'])
@Index('idx_classroom_permission_schedule', ['scheduleId'])
export class ClassroomParticipantPermissionEntity extends BranchScopedEntity {
  @Column({ name: 'schedule_id', type: 'uuid' })
  scheduleId!: string;

  @ManyToOne(() => ScheduleEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'schedule_id' })
  schedule!: ScheduleEntity;

  @Column({ name: 'student_id', type: 'uuid' })
  studentId!: string;

  @ManyToOne(() => StudentEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student!: StudentEntity;

  @Column({ name: 'can_use_mic', type: 'boolean', default: true })
  canUseMic!: boolean;

  @Column({ name: 'can_use_camera', type: 'boolean', default: true })
  canUseCamera!: boolean;

  @Column({ name: 'can_share_screen', type: 'boolean', default: false })
  canShareScreen!: boolean;

  @Column({ name: 'can_write_board', type: 'boolean', default: false })
  canWriteBoard!: boolean;

  @Column({ name: 'can_control_board', type: 'boolean', default: false })
  canControlBoard!: boolean;
}
