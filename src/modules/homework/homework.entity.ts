import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { ClassEntity } from '../class/class.entity';
import { ScheduleEntity } from '../schedule/schedule.entity';
import { HomeworkStatus } from './homework.enum';

@Entity('homework')
export class HomeworkEntity extends BranchScopedEntity {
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

  @Column({ name: 'title', type: 'varchar' })
  title!: string;

  @Column({ name: 'deadline', type: 'timestamptz' })
  deadline!: Date;

  @Column({ name: 'status', type: 'varchar' })
  status!: HomeworkStatus;

  @Column({ name: 'note', type: 'text', nullable: true })
  note?: string | null;
}
