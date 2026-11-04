import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { StaffEntity } from '../staff/staff.entity';
import { FileObjectEntity } from '../file-object/file-object.entity';

@Entity('staff_certificate')
export class StaffCertificateEntity extends BranchScopedEntity {
  @Column({ name: 'staff_id', type: 'uuid' })
  staffId!: string;

  @ManyToOne(() => StaffEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'staff_id' })
  staff!: StaffEntity;

  @Column({ name: 'title', type: 'varchar' })
  title!: string;

  @Column({ name: 'issuer', type: 'varchar', nullable: true })
  issuer?: string | null;

  @Column({ name: 'issued_at', type: 'date', nullable: true })
  issuedAt?: string | null;

  @Column({ name: 'expires_at', type: 'date', nullable: true })
  expiresAt?: string | null;

  @Column({ name: 'no_expiration', type: 'boolean', default: false })
  noExpiration!: boolean;

  @Column({ name: 'file_id', type: 'uuid', nullable: true })
  fileId?: string | null;

  @ManyToOne(() => FileObjectEntity, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'file_id' })
  file?: FileObjectEntity | null;

  @Column({ name: 'note', type: 'text', nullable: true })
  note?: string | null;
}
