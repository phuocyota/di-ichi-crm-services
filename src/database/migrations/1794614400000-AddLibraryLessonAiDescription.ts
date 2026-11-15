import type { MigrationInterface, QueryRunner } from 'typeorm';

// Mô tả do AI sinh cho bài giảng; null khi chưa sinh. RLS và quyền bảng hiện có áp dụng nguyên.
export class AddLibraryLessonAiDescription1794614400000 implements MigrationInterface {
  name = 'AddLibraryLessonAiDescription1794614400000';
  async up(q: QueryRunner): Promise<void> {
    await q.query(
      'ALTER TABLE library_lesson ADD COLUMN IF NOT EXISTS ai_description text',
    );
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query(
      'ALTER TABLE library_lesson DROP COLUMN IF EXISTS ai_description',
    );
  }
}
