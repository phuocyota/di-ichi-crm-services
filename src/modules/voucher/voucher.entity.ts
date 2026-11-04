import { Column, Entity } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';

@Entity('voucher')
export class VoucherEntity extends BranchScopedEntity {
  @Column({ name: 'code', type: 'varchar', unique: true })
  code!: string;

  @Column({ name: 'discount_type', type: 'varchar' })
  discountType!: string;

  @Column({ name: 'discount_value', type: 'bigint' })
  discountValue!: number;

  @Column({ name: 'valid_from', type: 'date' })
  validFrom!: string;

  @Column({ name: 'valid_to', type: 'date' })
  validTo!: string;

  @Column({ name: 'usage_limit', type: 'integer' })
  usageLimit!: number;

  @Column({ name: 'status', type: 'varchar' })
  status!: string;
}
