import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';
import { FileObjectEntity } from '../file-object/file-object.entity';
import { UserAccountEntity } from '../user-account/user-account.entity';

@Entity('document')
export class DocumentEntity extends BranchScopedEntity {
  @Column({ name: 'file_id', type: 'uuid' })
  fileId!: string;

  @ManyToOne(() => FileObjectEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'file_id' })
  file!: FileObjectEntity;

  @Column({ name: 'title', type: 'varchar' })
  title!: string;

  @Column({ name: 'type', type: 'varchar' })
  type!: string;

  @Column({ name: 'owner_id', type: 'uuid' })
  ownerId!: string;

  @ManyToOne(() => UserAccountEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'owner_id' })
  owner!: UserAccountEntity;
}
