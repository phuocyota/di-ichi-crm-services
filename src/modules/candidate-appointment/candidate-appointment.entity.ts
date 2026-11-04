import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { BranchEntity } from '../branch/branch.entity';
import { RoomEntity } from '../room/room.entity';
import { StaffEntity } from '../staff/staff.entity';
import { StudentEntity } from '../student/student.entity';

@Entity('candidate_appointment')
@Index('idx_candidate_appointment_branch_scheduled', [
  'branchId',
  'scheduledAt',
])
@Index('idx_candidate_appointment_candidate_scheduled', [
  'candidateId',
  'scheduledAt',
])
@Index('idx_candidate_appointment_staff_scheduled', [
  'assignedStaffId',
  'scheduledAt',
])
@Check(
  'ck_candidate_appointment_type',
  `"type" IN ('Test đầu vào', 'Tư vấn', 'Đóng học phí', 'Ký hợp đồng')`,
)
@Check(
  'ck_candidate_appointment_status',
  `"status" IN ('Mới tạo', 'Chờ xác nhận', 'Đã xác nhận', 'Đã hoàn thành', 'Đã hủy')`,
)
@Check(
  'ck_candidate_appointment_time',
  `"end_at" IS NULL OR "end_at" > "scheduled_at"`,
)
export class CandidateAppointmentEntity extends BranchScopedEntity {
  @Column({ name: 'candidate_id', type: 'uuid', nullable: true })
  candidateId?: string | null;

  @ManyToOne(() => StudentEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'candidate_id' })
  candidate?: StudentEntity | null;

  @Column({ name: 'customer_id', type: 'varchar', nullable: true })
  customerId?: string | null;

  @Column({ name: 'customer', type: 'varchar' })
  customer!: string;

  @Column({ name: 'phone', type: 'varchar' })
  phone!: string;

  @Column({ name: 'branch_id', type: 'uuid' })
  branchId!: string;

  @ManyToOne(() => BranchEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'branch_id' })
  branch!: BranchEntity;

  @Column({ name: 'assigned_staff_id', type: 'uuid', nullable: true })
  assignedStaffId?: string | null;

  @ManyToOne(() => StaffEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'assigned_staff_id' })
  assignedStaff?: StaffEntity | null;

  @Column({ name: 'room_id', type: 'uuid', nullable: true })
  roomId?: string | null;

  @ManyToOne(() => RoomEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'room_id' })
  room?: RoomEntity | null;

  @Column({ name: 'room', type: 'varchar' })
  roomName!: string;

  @Column({ name: 'scheduled_at', type: 'timestamptz' })
  scheduledAt!: Date;

  @Column({ name: 'end_at', type: 'timestamptz', nullable: true })
  endAt?: Date | null;

  @Column({ name: 'type', type: 'varchar' })
  type!: string;

  @Column({ name: 'content', type: 'text', nullable: true })
  content?: string | null;

  @Column({ name: 'status', type: 'varchar' })
  status!: string;

  @Column({ name: 'result', type: 'text', nullable: true })
  result?: string | null;

  @Column({ name: 'reminder_at', type: 'timestamptz', nullable: true })
  reminderAt?: Date | null;
}
