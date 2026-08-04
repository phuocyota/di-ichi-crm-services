import { Column, Entity } from 'typeorm';
import { BaseEntity } from 'src/common/sql/base.entity';

@Entity('department')
export class DepartmentEntity extends BaseEntity {
  @Column({ name: 'code', type: 'varchar', unique: true })
  code!: string;

  @Column({ name: 'name', type: 'varchar' })
  name!: string;

  @Column({ name: 'status', type: 'varchar' })
  status!: string;
}
