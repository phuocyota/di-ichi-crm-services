import { FileObjectEntity } from '../file-object/file-object.entity';
import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { HomeworkEntity } from './homework.entity';
import { StudentEntity } from '../student/student.entity';
import type { LessonPlanDto } from '../portal/lesson-plan.dto';

@Entity('homework_lesson')
@Unique('uq_homework_lesson_homework', ['homeworkId'])
export class HomeworkLessonEntity extends BranchScopedEntity {
  @Column({ name: 'homework_id', type: 'uuid' }) homeworkId!: string;
  @ManyToOne(() => HomeworkEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'homework_id' })
  homework!: HomeworkEntity;
  // Snapshot survives deletion/withdrawal of the original authoring record.
  @Column({ name: 'lesson_plan_id', type: 'uuid' }) lessonPlanId!: string;
  @Column({ type: 'jsonb' }) snapshot!: LessonPlanDto;
  @Column({ name: 'background_file_id', type: 'uuid', nullable: true })
  backgroundFileId!: string | null;
  @ManyToOne(() => FileObjectEntity, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'background_file_id' })
  backgroundFile!: FileObjectEntity | null;
  @Column({ name: 'cutoff_at', type: 'timestamptz' }) cutoffAt!: Date;
}
@Entity('homework_learner')
@Unique('uq_homework_learner_student', ['homeworkId', 'studentId'])
export class HomeworkLearnerEntity extends BranchScopedEntity {
  @Column({ name: 'homework_id', type: 'uuid' }) homeworkId!: string;
  @ManyToOne(() => HomeworkEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'homework_id' })
  homework!: HomeworkEntity;
  @Column({ name: 'student_id', type: 'uuid' }) studentId!: string;
  @ManyToOne(() => StudentEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'student_id' })
  student!: StudentEntity;
  @Column({ name: 'first_viewed_at', type: 'timestamptz', nullable: true })
  firstViewedAt!: Date | null;
  @Column({ name: 'last_viewed_at', type: 'timestamptz', nullable: true })
  lastViewedAt!: Date | null;
  @Column({ name: 'answer_version', type: 'int', default: 0 })
  answerVersion!: number;
}
@Entity('homework_answer')
@Unique('uq_homework_answer_request', ['learnerId', 'requestId'])
@Unique('uq_homework_answer_sequence', ['learnerId', 'sequence'])
@Index('idx_homework_answer_time', ['learnerId', 'answeredAt'])
export class HomeworkAnswerEntity extends BranchScopedEntity {
  @Column({ name: 'learner_id', type: 'uuid' }) learnerId!: string;
  @ManyToOne(() => HomeworkLearnerEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'learner_id' })
  learner!: HomeworkLearnerEntity;
  @Column({ name: 'request_id', type: 'uuid' }) requestId!: string;
  @Column({ name: 'block_id', type: 'uuid' }) blockId!: string;
  @Column({ type: 'jsonb' }) values!: number[];
  @Column({ type: 'int' }) sequence!: number;
  @Column({ name: 'answered_at', type: 'timestamptz' }) answeredAt!: Date;
}
