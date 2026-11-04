import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { StudentEntity } from '../student/student.entity';
import { CourseEntity } from '../course/course.entity';
import { FileObjectEntity } from '../file-object/file-object.entity';

@Entity('student_certificate')
export class StudentCertificateEntity extends BranchScopedEntity {
  @Column({ name: 'student_id', type: 'uuid' })
  studentId!: string;

  @ManyToOne(() => StudentEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student!: StudentEntity;

  @Column({ name: 'course_id', type: 'uuid' })
  courseId!: string;

  @ManyToOne(() => CourseEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'course_id' })
  course!: CourseEntity;

  @Column({ name: 'title', type: 'varchar' })
  title!: string;

  @Column({ name: 'issued_at', type: 'date', nullable: true })
  issuedAt?: string | null;

  @Column({ name: 'expected_at', type: 'date', nullable: true })
  expectedAt?: string | null;

  @Column({ name: 'status', type: 'varchar' })
  status!: string;

  @Column({ name: 'issuer', type: 'varchar', nullable: true })
  issuer?: string | null;

  @Column({
    name: 'score',
    type: 'decimal',
    nullable: true,
    precision: 10,
    scale: 2,
  })
  score?: number | null;

  @Column({ name: 'file_id', type: 'uuid', nullable: true })
  fileId?: string | null;

  @ManyToOne(() => FileObjectEntity, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'file_id' })
  file?: FileObjectEntity | null;

  @Column({ name: 'note', type: 'text', nullable: true })
  note?: string | null;
}
