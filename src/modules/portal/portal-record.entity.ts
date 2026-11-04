import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { ClassEntity } from '../class/class.entity';
import type { PortalContent } from './portal.types';

@Entity('portal_record')
@Index('idx_portal_record_class_kind', ['classId', 'kind'])
export class PortalRecordEntity extends BranchScopedEntity {
  @Column({ name: 'class_id', type: 'uuid', nullable: true }) classId!:
    string | null;
  @ManyToOne(() => ClassEntity, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'class_id' })
  class!: ClassEntity;
  @Column({ type: 'varchar' }) kind!: string;
  @Column({ name: 'owner_id', type: 'uuid', nullable: true }) ownerId!:
    string | null;
  @Column({ name: 'parent_id', type: 'uuid', nullable: true }) parentId!:
    string | null;
  @Column({ type: 'jsonb', default: {} }) content!: PortalContent;
}
