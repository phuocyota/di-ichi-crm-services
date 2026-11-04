import { Column, Entity } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';

@Entity('course')
export class CourseEntity extends BranchScopedEntity {
  @Column({ name: 'code', type: 'varchar', unique: true })
  code!: string;

  @Column({ name: 'name', type: 'varchar' })
  name!: string;

  @Column({ name: 'level', type: 'varchar', nullable: true })
  level?: string | null;

  @Column({ name: 'age_range', type: 'varchar', nullable: true })
  ageRange?: string | null;

  @Column({ name: 'duration', type: 'varchar', nullable: true })
  duration?: string | null;

  @Column({ name: 'output_certificate', type: 'text', nullable: true })
  outputCertificate?: string | null;

  @Column({ name: 'orientation', type: 'text', nullable: true })
  orientation?: string | null;

  @Column({ name: 'default_tuition_fee', type: 'bigint', nullable: true })
  defaultTuitionFee!: number | null;

  @Column({ name: 'status', type: 'varchar' })
  status!: string;
}
