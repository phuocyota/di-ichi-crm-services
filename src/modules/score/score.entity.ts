import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { StudentEntity } from '../student/student.entity';
import { ClassEntity } from '../class/class.entity';
import { ScheduleEntity } from '../schedule/schedule.entity';
import { StaffEntity } from '../staff/staff.entity';

@Entity('score')
export class ScoreEntity extends BranchScopedEntity {
  @Column({ name: 'student_id', type: 'uuid' })
  studentId!: string;

  @ManyToOne(() => StudentEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student!: StudentEntity;

  @Column({ name: 'class_id', type: 'uuid' })
  classId!: string;

  @ManyToOne(() => ClassEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'class_id' })
  class!: ClassEntity;

  @Column({ name: 'schedule_id', type: 'uuid', nullable: true })
  scheduleId?: string | null;

  @ManyToOne(() => ScheduleEntity, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'schedule_id' })
  schedule?: ScheduleEntity | null;

  @Column({ name: 'teacher_id', type: 'uuid' })
  teacherId!: string;

  @ManyToOne(() => StaffEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'teacher_id' })
  teacher!: StaffEntity;

  @Column({ name: 'title', type: 'varchar' })
  title!: string;

  @Column({ name: 'subject', type: 'varchar' })
  subject!: string;

  @Column({ name: 'score_date', type: 'date' })
  scoreDate!: string;

  @Column({ name: 'score', type: 'decimal', precision: 10, scale: 2 })
  score!: number;

  @Column({ name: 'max_score', type: 'decimal', precision: 10, scale: 2 })
  maxScore!: number;

  @Column({ name: 'rank', type: 'integer', nullable: true })
  rank?: number | null;

  @Column({ name: 'note', type: 'text', nullable: true })
  note?: string | null;
}
