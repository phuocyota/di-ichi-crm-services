import {
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  JoinColumn,
  ManyToOne,
  UpdateDateColumn,
} from 'typeorm';
import { BranchEntity } from '../branch/branch.entity';

// Giữ nguyên audit metadata của CRM cũ. Base riêng tránh override nullable/timestamp
// không được TypeORM hỗ trợ, không làm thay đổi schema các module hiện hữu.
export abstract class ShiftReportBaseEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy?: string;

  @Column({ name: 'updated_by', type: 'uuid', nullable: true })
  updatedBy?: string;

  @Column({ name: 'scope_branch_id', type: 'uuid', nullable: false })
  scopeBranchId!: string;

  @ManyToOne(() => BranchEntity, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'scope_branch_id' })
  branch!: BranchEntity;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
