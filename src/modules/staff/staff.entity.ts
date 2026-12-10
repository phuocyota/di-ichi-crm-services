import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { BranchEntity } from '../branch/branch.entity';
import { DepartmentEntity } from '../department/department.entity';
import { PositionEntity } from '../position/position.entity';
import { SpecialtyEntity } from '../specialty/specialty.entity';

@Entity('staff')
// Email chỉ unique giữa nhân sự còn hoạt động: người nghỉ việc trả email cho hồ sơ mới.
// Mã nhân viên vẫn unique vĩnh viễn (người quay lại làm nhận mã mới).
@Index('uq_staff_email_active', ['email'], {
  unique: true,
  where: `"deleted_at" IS NULL AND lower("status") <> 'inactive'`,
})
export class StaffEntity extends BranchScopedEntity {
  @Column({ name: 'code', type: 'varchar', unique: true })
  code!: string;

  @Column({ name: 'branch_id', type: 'uuid' })
  branchId!: string;

  @ManyToOne(() => BranchEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'branch_id' })
  branch!: BranchEntity;

  @Column({ name: 'department_id', type: 'uuid', nullable: true })
  departmentId?: string | null;

  @ManyToOne(() => DepartmentEntity, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'department_id' })
  department?: DepartmentEntity | null;

  @Column({ name: 'position_id', type: 'uuid', nullable: true })
  positionId?: string | null;

  @ManyToOne(() => PositionEntity, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'position_id' })
  position?: PositionEntity | null;

  @Column({ name: 'specialty_id', type: 'uuid', nullable: true })
  specialtyId?: string | null;

  @ManyToOne(() => SpecialtyEntity, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'specialty_id' })
  specialty?: SpecialtyEntity | null;

  @Column({ name: 'name', type: 'varchar' })
  name!: string;

  @Column({ name: 'type', type: 'varchar' })
  type!: string;

  @Column({ name: 'phone', type: 'varchar', nullable: true })
  phone?: string | null;

  @Column({ name: 'email', type: 'varchar', nullable: true })
  email?: string | null;

  @Column({ name: 'status', type: 'varchar' })
  status!: string;

  @Column({ name: 'start_date', type: 'date', nullable: true })
  startDate?: string | null;

  @Column({ name: 'birth_date', type: 'date', nullable: true })
  birthDate?: string | null;

  @Column({ name: 'gender', type: 'varchar', nullable: true })
  gender?: string | null;

  @Column({ name: 'citizen_id', type: 'varchar', nullable: true, unique: true })
  citizenId?: string | null;

  @Column({ name: 'address', type: 'text', nullable: true })
  address?: string | null;

  @Column({ name: 'major', type: 'varchar', nullable: true })
  major?: string | null;

  @Column({ name: 'degree', type: 'varchar', nullable: true })
  degree?: string | null;

  @Column({ name: 'experience_years', type: 'integer', nullable: true })
  experienceYears?: number | null;

  @Column({ name: 'languages', type: 'jsonb', nullable: true })
  languages?: Record<string, unknown> | null;

  @Column({ name: 'skills', type: 'jsonb', nullable: true })
  skills?: Record<string, unknown> | null;

  @Column({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt?: Date | null;
}
