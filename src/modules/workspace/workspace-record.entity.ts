import { Column, Entity, Index } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';

export const HRM_EMPLOYEE_DRAFT_KIND = 'hrm-employee-draft';

@Entity('crm_workspace_record')
@Index('idx_crm_workspace_kind', ['kind'])
export class WorkspaceRecordEntity extends BranchScopedEntity {
  @Column({ type: 'varchar' }) kind!: string;
  @Column({ type: 'varchar' }) name!: string;
  @Column({ type: 'varchar', default: 'active' }) status!: string;
  @Column({ type: 'jsonb', default: {} }) content!: Record<string, unknown>;
}
