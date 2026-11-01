import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateLessonLibrary1793404800000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE library_lesson (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), scope_branch_id uuid NOT NULL REFERENCES branch(id),
      created_at timestamp NOT NULL DEFAULT now(), updated_at timestamp NOT NULL DEFAULT now(), created_by uuid, updated_by uuid,
      title varchar(300) NOT NULL, description text NOT NULL DEFAULT '', subject varchar NOT NULL DEFAULT '',
      grade varchar NOT NULL DEFAULT '', topic varchar NOT NULL DEFAULT '', status varchar NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','archived')),
      class_ids uuid[] NOT NULL DEFAULT '{}', audiences varchar[] NOT NULL DEFAULT '{TEACHER,STUDENT}')`);
    await q.query(
      `CREATE INDEX idx_library_lesson_branch_status ON library_lesson(scope_branch_id,status)`,
    );
    await q.query(
      `CREATE INDEX idx_library_lesson_classes ON library_lesson USING gin(class_ids)`,
    );
    await q.query(`CREATE TABLE library_asset (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), scope_branch_id uuid NOT NULL REFERENCES branch(id),
      created_at timestamp NOT NULL DEFAULT now(), updated_at timestamp NOT NULL DEFAULT now(), created_by uuid, updated_by uuid,
      lesson_id uuid NOT NULL REFERENCES library_lesson(id) ON DELETE CASCADE, name varchar NOT NULL, kind varchar NOT NULL,
      url text, mime_type varchar, size_bytes integer NOT NULL DEFAULT 0, storage_key varchar)`);
    await q.query(
      `CREATE INDEX idx_library_asset_lesson ON library_asset(lesson_id)`,
    );
    // Fresh installations get these policies in EnforceAdminBranchScope. Existing
    // installations register the new tables without rebuilding all legacy rules.
    const installed = (await q.query(
      `SELECT to_regprocedure('branch_security.current_branch()') IS NOT NULL AS installed`,
    )) as { installed: boolean }[];
    if (installed[0]?.installed) {
      for (const table of ['library_lesson', 'library_asset']) {
        await q.query(
          `INSERT INTO branch_security.protected_table(name) VALUES ($1) ON CONFLICT DO NOTHING`,
          [table],
        );
        await q.query(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY`);
        await q.query(`ALTER TABLE ${table} FORCE ROW LEVEL SECURITY`);
        for (const [name, action, condition] of [
          ['branch_read', 'SELECT', 'USING'],
          ['branch_insert', 'INSERT', 'WITH CHECK'],
          ['branch_update', 'UPDATE', 'USING'],
          ['branch_delete', 'DELETE', 'USING'],
        ])
          await q.query(
            `CREATE POLICY ${name} ON ${table} FOR ${action} ${condition} (branch_security.current_branch() IS NULL OR scope_branch_id=branch_security.current_branch())${action === 'UPDATE' ? ' WITH CHECK (branch_security.current_branch() IS NULL OR scope_branch_id=branch_security.current_branch())' : ''}`,
          );
        await q.query(
          `CREATE TRIGGER branch_scope_write BEFORE INSERT OR UPDATE ON ${table} FOR EACH ROW EXECUTE FUNCTION branch_security.enforce_write()`,
        );
        await q.query(
          `CREATE TRIGGER branch_scope_delete BEFORE DELETE ON ${table} FOR EACH ROW EXECUTE FUNCTION branch_security.enforce_delete()`,
        );
      }
      await q.query(
        `INSERT INTO branch_security.reference_rule(source_table,source_column,target_table) VALUES ('library_asset','lesson_id','library_lesson') ON CONFLICT DO NOTHING`,
      );
    }
  }
  down(): Promise<void> {
    return Promise.reject(
      new Error(
        'Library contains teaching materials; restore a reviewed backup to revert.',
      ),
    );
  }
}
