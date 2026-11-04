import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { BranchEntity } from '../branch/branch.entity';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { StudentStatus } from 'src/common/enum/student-status.enum';

@Entity('student')
@Index('idx_student_assigned_sale_user', ['assignedSaleUserId'])
export class StudentEntity extends BranchScopedEntity {
  @Column({ name: 'code', type: 'varchar', unique: true })
  code!: string;

  @Column({ name: 'branch_id', type: 'uuid' })
  branchId!: string;

  @ManyToOne(() => BranchEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'branch_id' })
  branch!: BranchEntity;

  @Column({ name: 'assigned_sale_user_id', type: 'uuid', nullable: true })
  assignedSaleUserId?: string | null;

  @ManyToOne(() => UserAccountEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({
    name: 'assigned_sale_user_id',
    foreignKeyConstraintName: 'fk_student_assigned_sale_user',
  })
  assignedSaleUser?: UserAccountEntity | null;

  @Column({ name: 'name', type: 'varchar' })
  name!: string;

  @Column({ name: 'gender', type: 'varchar', nullable: true })
  gender?: string | null;

  @Column({ name: 'birth_date', type: 'date', nullable: true })
  birthDate?: string | null;

  @Column({ name: 'birth_date_estimated', type: 'boolean', default: false })
  birthDateEstimated!: boolean;

  @Column({ name: 'phone', type: 'varchar', nullable: true })
  phone?: string | null;

  @Column({ name: 'email', type: 'varchar', nullable: true })
  email?: string | null;

  @Column({ name: 'avatar_url', type: 'text', nullable: true })
  avatarUrl?: string | null;

  @Column({ name: 'school', type: 'varchar', nullable: true })
  school?: string | null;

  @Column({ name: 'class_name', type: 'varchar', nullable: true })
  className?: string | null;

  @Column({ name: 'address', type: 'text', nullable: true })
  address?: string | null;

  @Column({ name: 'status', type: 'varchar' })
  status!: StudentStatus;

  @Column({ name: 'enrollment_date', type: 'date', nullable: true })
  enrollmentDate?: string | null;

  @Column({ name: 'note', type: 'text', nullable: true })
  note?: string | null;

  @Column({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt?: Date | null;
}
