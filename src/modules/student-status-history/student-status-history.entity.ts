import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { StudentEntity } from '../student/student.entity';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { StudentStatus } from 'src/common/enum/student-status.enum';

@Entity('student_status_history')
export class StudentStatusHistoryEntity extends BranchScopedEntity {
  @Column({ name: 'student_id', type: 'uuid' })
  studentId!: string;

  @ManyToOne(() => StudentEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student!: StudentEntity;

  @Column({ name: 'from_status', type: 'varchar', nullable: true })
  fromStatus?: StudentStatus | null;

  @Column({ name: 'to_status', type: 'varchar' })
  toStatus!: StudentStatus;

  @Column({ name: 'from_date', type: 'date', nullable: true })
  fromDate?: string | null;

  @Column({ name: 'to_date', type: 'date', nullable: true })
  toDate?: string | null;

  @Column({ name: 'reason', type: 'text', nullable: true })
  reason?: string | null;

  @Column({ name: 'actor_id', type: 'uuid', nullable: true })
  actorId?: string | null;

  @ManyToOne(() => UserAccountEntity, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'actor_id' })
  actor?: UserAccountEntity | null;
}
