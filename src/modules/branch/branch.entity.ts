import { Column, Entity } from 'typeorm';
import { BaseEntity } from 'src/common/sql/base.entity';

@Entity('branch')
export class BranchEntity extends BaseEntity {
  @Column({ name: 'code', type: 'varchar', unique: true })
  code!: string;

  @Column({ name: 'name', type: 'varchar' })
  name!: string;

  @Column({ name: 'address', type: 'text', nullable: true })
  address?: string | null;

  @Column({ name: 'status', type: 'varchar' })
  status!: string;
}
