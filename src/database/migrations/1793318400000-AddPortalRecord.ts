import { MigrationInterface, QueryRunner } from 'typeorm';
export class AddPortalRecord1793318400000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE IF NOT EXISTS portal_record (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(), created_by uuid, updated_by uuid,
      class_id uuid NOT NULL REFERENCES class(id) ON DELETE CASCADE, kind varchar NOT NULL,
      owner_id uuid, parent_id uuid, content jsonb NOT NULL DEFAULT '{}')`);
    await q.query(
      'CREATE INDEX IF NOT EXISTS idx_portal_record_class_kind ON portal_record(class_id, kind)',
    );
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query('DROP TABLE portal_record');
  }
}
