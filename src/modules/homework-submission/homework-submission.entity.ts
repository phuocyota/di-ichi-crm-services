import { Column, Entity, Unique, JoinColumn, ManyToOne } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { HomeworkEntity } from '../homework/homework.entity';
import { StudentEntity } from '../student/student.entity';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { HomeworkSubmissionStatus } from './homework-submission.enum';

@Entity('homework_submission')
@Unique('uq_homework_submission_0', ['homeworkId', 'studentId'])
export class HomeworkSubmissionEntity extends BranchScopedEntity {
  @Column({ name: 'homework_id', type: 'uuid' })
  homeworkId!: string;

  @ManyToOne(() => HomeworkEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'homework_id' })
  homework!: HomeworkEntity;

  @Column({ name: 'student_id', type: 'uuid' })
  studentId!: string;

  @ManyToOne(() => StudentEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student!: StudentEntity;

  @Column({ name: 'status', type: 'varchar' })
  status!: HomeworkSubmissionStatus;

  @Column({ name: 'submitted_at', type: 'timestamptz', nullable: true })
  submittedAt?: Date | null;

  @Column({
    name: 'score',
    type: 'decimal',
    nullable: true,
    precision: 10,
    scale: 2,
  })
  score?: number | null;

  @Column({
    name: 'max_score',
    type: 'decimal',
    nullable: true,
    precision: 10,
    scale: 2,
  })
  maxScore?: number | null;

  @Column({ name: 'note', type: 'text', nullable: true })
  note?: string | null;

  @Column({ name: 'marked_by', type: 'uuid', nullable: true })
  markedBy?: string | null;

  @ManyToOne(() => UserAccountEntity, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'marked_by' })
  markedByRelation?: UserAccountEntity | null;
}
