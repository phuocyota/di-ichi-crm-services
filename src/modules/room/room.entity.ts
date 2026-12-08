import { Column, Entity, Unique, JoinColumn, ManyToOne } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { BranchEntity } from '../branch/branch.entity';

@Entity('room')
@Unique('uq_room_0', ['branchId', 'code'])
export class RoomEntity extends BranchScopedEntity {
  @Column({ name: 'branch_id', type: 'uuid' })
  branchId!: string;

  @ManyToOne(() => BranchEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'branch_id' })
  branch!: BranchEntity;

  @Column({ name: 'code', type: 'varchar' })
  code!: string;

  @Column({ name: 'name', type: 'varchar' })
  name!: string;

  @Column({ name: 'capacity', type: 'integer' })
  capacity!: number;

  @Column({ name: 'equipment', type: 'jsonb', nullable: true })
  equipment?: Record<string, unknown> | null;

  @Column({ name: 'status', type: 'varchar' })
  status!: string;

  /** Mô tả phòng (vị trí, tầng, hướng…); dùng cho luồng dựng mô hình 3D văn phòng. */
  @Column({ name: 'description', type: 'text', nullable: true })
  description?: string | null;
}
