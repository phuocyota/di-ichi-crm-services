import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from 'src/common/sql/base.entity';

@Entity('crm_workspace_record')
@Index('idx_crm_workspace_kind', ['kind'])
export class WorkspaceRecordEntity extends BaseEntity {
  @Column({ type: 'varchar' }) kind!: string;
  @Column({ type: 'varchar' }) name!: string;
  @Column({ type: 'varchar', default: 'active' }) status!: string;
  @Column({ type: 'jsonb', default: {} }) content!: Record<string, unknown>;
}
