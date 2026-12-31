import { Column, Entity, Unique, JoinColumn, ManyToOne, Index } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { StaffEntity } from '../staff/staff.entity';
import { StudentEntity } from '../student/student.entity';
import { UserStatus } from './user-account.enum';

@Entity('user')
@Index('uq_user_email_normalized', { synchronize: false })
@Unique('uq_user_0', ['staffId'])
@Unique('uq_user_student', ['studentId'])
export class UserAccountEntity extends BranchScopedEntity {
  @Column({ name: 'staff_id', type: 'uuid', nullable: true })
  staffId?: string | null;

  @ManyToOne(() => StaffEntity, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'staff_id' })
  staff?: StaffEntity | null;

  @Column({ name: 'student_id', type: 'uuid', nullable: true })
  studentId?: string | null;

  @ManyToOne(() => StudentEntity, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student?: StudentEntity | null;

  @Column({ name: 'email', type: 'varchar', unique: true })
  email!: string;

  @Column({ name: 'password_hash', type: 'varchar', select: false })
  passwordHash!: string;

  @Column({ name: 'token_version', type: 'integer', default: 0 })
  tokenVersion!: number;

  @Column({
    name: 'status',
    type: 'enum',
    enum: UserStatus,
    enumName: 'user_status_enum',
  })
  status!: UserStatus;

  @Column({ name: 'avatar_file_id', type: 'uuid', nullable: true })
  avatarFileId?: string | null;

  @Column({ name: 'last_login_at', type: 'timestamptz', nullable: true })
  lastLoginAt?: Date | null;

  @Column({ name: 'locked_at', type: 'timestamptz', nullable: true })
  lockedAt?: Date | null;
}
