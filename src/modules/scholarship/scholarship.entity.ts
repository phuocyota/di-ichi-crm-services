import { Column, Entity } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';

@Entity('scholarship')
export class ScholarshipEntity extends BranchScopedEntity {
  @Column({ name: 'code', type: 'varchar', unique: true })
  code!: string;

  @Column({ name: 'name', type: 'varchar' })
  name!: string;

  @Column({ name: 'discount_type', type: 'varchar' })
  discountType!: string;

  @Column({ name: 'discount_value', type: 'bigint' })
  discountValue!: number;

  @Column({ name: 'valid_from', type: 'date' })
  validFrom!: string;

  @Column({ name: 'valid_to', type: 'date' })
  validTo!: string;

  @Column({ name: 'status', type: 'varchar' })
  status!: string;
}
