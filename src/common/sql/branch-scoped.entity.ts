import { Column } from 'typeorm';
import { BaseEntity } from './base.entity';

// Scope tách khỏi 5 cột audit của BaseEntity, giữ nguyên schema legacy.
export abstract class BranchScopedEntity extends BaseEntity {
  @Column({ name: 'scope_branch_id', type: 'uuid', nullable: true })
  scopeBranchId?: string | null;
}
