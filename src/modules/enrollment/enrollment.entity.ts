import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { StudentEntity } from '../student/student.entity';
import { ClassEntity } from '../class/class.entity';

@Entity('enrollment')
@Index('uq_enrollment_partial_0', ['studentId', 'classId'], {
  unique: true,
  where: 'is_current = true',
})
export class EnrollmentEntity extends BranchScopedEntity {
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

  @Column({ name: 'enrolled_at', type: 'date' })
  enrolledAt!: string;

  @Column({ name: 'expires_at', type: 'date', nullable: true })
  expiresAt?: string | null;

  @Column({ name: 'ended_at', type: 'date', nullable: true })
  endedAt?: string | null;

  @Column({ name: 'status', type: 'varchar' })
  status!: string;

  @Column({ name: 'reason', type: 'text', nullable: true })
  reason?: string | null;

  @Column({ name: 'is_current', type: 'boolean', default: true })
  isCurrent!: boolean;
}
