import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { CourseEntity } from '../course/course.entity';
import type { ClassSchedulePlan } from './class-schedule-plan';

@Entity('class')
export class ClassEntity extends BranchScopedEntity {
  @Column({ name: 'planned_schedule', type: 'jsonb', nullable: true })
  plannedSchedule?: ClassSchedulePlan | null;
  @Column({ name: 'code', type: 'varchar', unique: true })
  code!: string;

  @Column({ name: 'course_id', type: 'uuid' })
  courseId!: string;

  @ManyToOne(() => CourseEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'course_id' })
  course!: CourseEntity;

  @Column({ name: 'name', type: 'varchar' })
  name!: string;

  @Column({ name: 'max_size', type: 'integer' })
  maxSize!: number;

  @Column({ name: 'start_date', type: 'date' })
  startDate!: string;

  @Column({ name: 'end_date', type: 'date' })
  endDate!: string;

  @Column({ name: 'status', type: 'varchar' })
  status!: string;

  @Column({ name: 'note', type: 'text', nullable: true })
  note?: string | null;

  @Column({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt?: Date | null;
}
