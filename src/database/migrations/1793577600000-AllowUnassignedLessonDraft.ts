import { MigrationInterface, QueryRunner } from 'typeorm';

export class AllowUnassignedLessonDraft1793577600000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query(
      'ALTER TABLE portal_record ALTER COLUMN class_id DROP NOT NULL',
    );
    await q.query(`ALTER TABLE portal_record ADD CONSTRAINT ck_portal_record_unassigned_draft CHECK (
      class_id IS NOT NULL OR (
        kind = 'teacher-plan' AND owner_id IS NOT NULL
        AND (content->>'status') IS NOT DISTINCT FROM 'draft'
      )
    )`);
  }
  down(): Promise<void> {
    return Promise.reject(
      new Error(
        'Unassigned lesson drafts may contain teaching content. Restore a reviewed backup to revert.',
      ),
    );
  }
}
