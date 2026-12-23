import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
} from 'typeorm';
import { BranchScopedEntity } from 'src/common/sql/branch-scoped.entity';

@Entity('library_lesson')
@Index(['scopeBranchId', 'status'])
export class LibraryLessonEntity extends BranchScopedEntity {
  @Column({ type: 'varchar', length: 300 }) title!: string;
  @Column({ type: 'text', default: '' }) description!: string;
  // Chỉ hệ thống AI ghi; không có trong DTO nên giáo viên/admin không sửa qua API.
  @Column({ name: 'ai_description', type: 'text', nullable: true })
  aiDescription!: string | null;
  @Column({ type: 'varchar', default: '' }) subject!: string;
  @Column({ type: 'varchar', default: '' }) grade!: string;
  @Column({ type: 'varchar', default: '' }) topic!: string;
  @Column({ type: 'varchar', default: 'draft' }) status!: string;
  @Column({ name: 'class_ids', type: 'uuid', array: true, default: '{}' })
  classIds!: string[];
  // Tài khoản giáo viên được chủ bài chia sẻ riêng (chỉ xem), độc lập với lớp/đối tượng.
  @Column({
    name: 'shared_user_ids',
    type: 'uuid',
    array: true,
    default: '{}',
  })
  sharedUserIds!: string[];
  @Column({ type: 'varchar', array: true, default: '{TEACHER,STUDENT}' })
  audiences!: string[];
  @OneToMany(() => LibraryAssetEntity, (a) => a.lesson)
  assets!: LibraryAssetEntity[];
}

@Entity('library_asset')
export class LibraryAssetEntity extends BranchScopedEntity {
  @Column({ name: 'lesson_id', type: 'uuid' }) lessonId!: string;
  @ManyToOne(() => LibraryLessonEntity, (l) => l.assets, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'lesson_id' })
  lesson!: LibraryLessonEntity;
  @Column({ type: 'varchar' }) name!: string;
  @Column({ type: 'varchar' }) kind!: string;
  @Column({ type: 'text', nullable: true }) url!: string | null;
  @Column({ name: 'mime_type', type: 'varchar', nullable: true }) mimeType!:
    string | null;
  @Column({ name: 'size_bytes', type: 'integer', default: 0 })
  sizeBytes!: number;
  @Column({
    name: 'storage_key',
    type: 'varchar',
    nullable: true,
    select: false,
  })
  storageKey!: string | null;
}
