import type { MigrationInterface, QueryRunner } from 'typeorm';

// Chia sẻ bài giảng cho từng giáo viên cùng chi nhánh. RLS và quyền bảng hiện có áp dụng nguyên.
export class AddLibraryLessonShares1795737600000 implements MigrationInterface {
  name = 'AddLibraryLessonShares1795737600000';
  async up(q: QueryRunner): Promise<void> {
    await q.query(
      "ALTER TABLE library_lesson ADD COLUMN IF NOT EXISTS shared_user_ids uuid[] NOT NULL DEFAULT '{}'",
    );
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query(
      'ALTER TABLE library_lesson DROP COLUMN IF EXISTS shared_user_ids',
    );
  }
}
