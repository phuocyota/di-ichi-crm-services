import { Column, Entity, Unique, JoinColumn, ManyToOne } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { ScheduleEntity } from '../schedule/schedule.entity';
import { StudentEntity } from '../student/student.entity';

@Entity('attendance_record')
@Unique('uq_attendance_record_0', ['scheduleId', 'studentId'])
export class AttendanceRecordEntity extends BranchScopedEntity {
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

  @Column({ name: 'checked_in_at', type: 'timestamptz' })
  checkedInAt!: Date;
}
