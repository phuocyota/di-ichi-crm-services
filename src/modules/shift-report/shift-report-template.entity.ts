import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { DepartmentEntity } from '../department/department.entity';
import { ShiftReportBaseEntity } from './shift-report-base.entity';
import { ShiftReportTemplateStatus } from './shift-report.enum';

@Entity('shift_report_template')
@Unique('uq_shift_report_template_version', [
  'scopeBranchId',
  'departmentId',
  'code',
  'version',
])
@Index(
  'uq_shift_report_template_published',
  ['scopeBranchId', 'departmentId', 'code'],
  {
    unique: true,
    where: "status = 'published'",
  },
)
@Index('idx_shift_report_template_scope', [
  'scopeBranchId',
  'departmentId',
  'status',
  'code',
])
@Index('idx_shift_report_template_branch_scope', ['scopeBranchId'])
export class ShiftReportTemplateEntity extends ShiftReportBaseEntity {
  @Column({ name: 'department_id', type: 'uuid' }) departmentId!: string;
  @ManyToOne(() => DepartmentEntity, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'department_id' })
  department!: DepartmentEntity;
  @Column({ type: 'varchar', length: 64 }) code!: string;
  @Column({ type: 'integer' }) version!: number;
  @Column({ name: 'lock_version', type: 'integer', default: 1 })
  lockVersion!: number;
  @Column({ type: 'varchar', length: 200 }) name!: string;
  @Column({
    type: 'varchar',
    length: 24,
    default: ShiftReportTemplateStatus.DRAFT,
  })
  status!: ShiftReportTemplateStatus;
  @Column({ type: 'jsonb' }) definition!: Record<string, unknown>;
  @Column({ name: 'published_at', type: 'timestamptz', nullable: true })
  publishedAt!: Date | null;
  @Column({
    name: 'definition_hash',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  definitionHash!: string | null;
}
