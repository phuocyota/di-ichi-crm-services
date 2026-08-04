import { Column, Entity } from 'typeorm';
import { BaseEntity } from 'src/common/sql/base.entity';

@Entity('permission')
export class PermissionEntity extends BaseEntity {
  @Column({ name: 'code', type: 'varchar', unique: true })
  code!: string;

  @Column({ name: 'name', type: 'varchar' })
  name!: string;
}
