import { Column, Entity } from 'typeorm';
import { BaseEntity } from 'src/common/sql/base.entity';

@Entity('course')
export class CourseEntity extends BaseEntity {
  @Column({ name: 'code', type: 'varchar', unique: true })
  code!: string;

  @Column({ name: 'name', type: 'varchar' })
  name!: string;

  @Column({ name: 'level', type: 'varchar', nullable: true })
  level?: string | null;

  @Column({ name: 'default_tuition_fee', type: 'bigint' })
  defaultTuitionFee!: number;

  @Column({ name: 'status', type: 'varchar' })
  status!: string;
}
