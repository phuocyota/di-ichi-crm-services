import { Column, Entity } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';

@Entity('permission')
export class PermissionEntity extends BranchScopedEntity {
  @Column({ name: 'code', type: 'varchar', unique: true })
  code!: string;

  @Column({ name: 'name', type: 'varchar' })
  name!: string;
}
