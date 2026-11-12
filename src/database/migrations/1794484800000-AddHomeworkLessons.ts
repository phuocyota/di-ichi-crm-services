import type { MigrationInterface, QueryRunner } from 'typeorm';
import { registerBranchSecurityTables } from '../branch-security-table';
import { refreshBranchReadiness } from '../branch-security';
const tables = ['homework_lesson', 'homework_learner', 'homework_answer'];
const audit = `id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamp NOT NULL DEFAULT now(), updated_at timestamp NOT NULL DEFAULT now(), created_by uuid, updated_by uuid, scope_branch_id uuid`;
export class AddHomeworkLessons1794484800000 implements MigrationInterface {
  name = 'AddHomeworkLessons1794484800000';
  async up(q: QueryRunner): Promise<void> {
    await q.query(
      `CREATE TABLE homework_lesson (${audit}, homework_id uuid NOT NULL UNIQUE REFERENCES homework(id) ON DELETE RESTRICT, lesson_plan_id uuid NOT NULL, snapshot jsonb NOT NULL, background_file_id uuid REFERENCES file_object(id) ON DELETE RESTRICT, cutoff_at timestamptz NOT NULL)`,
    );
    await q.query(
      `CREATE TABLE homework_learner (${audit}, homework_id uuid NOT NULL REFERENCES homework(id) ON DELETE RESTRICT, student_id uuid NOT NULL REFERENCES student(id) ON DELETE RESTRICT, first_viewed_at timestamptz, last_viewed_at timestamptz, answer_version integer NOT NULL DEFAULT 0, UNIQUE(homework_id,student_id))`,
    );
    await q.query(
      `CREATE TABLE homework_answer (${audit}, learner_id uuid NOT NULL REFERENCES homework_learner(id) ON DELETE RESTRICT, request_id uuid NOT NULL, block_id uuid NOT NULL, "values" jsonb NOT NULL, sequence integer NOT NULL, answered_at timestamptz NOT NULL, UNIQUE(learner_id,request_id), UNIQUE(learner_id,sequence))`,
    );
    await q.query(
      'CREATE INDEX idx_homework_answer_time ON homework_answer(learner_id,answered_at)',
    );
    await registerBranchSecurityTables(q, tables);
    // Existing application role must receive the same privileges as the homework table.
    // No user/role permissions or superuser/RLS bypass privileges are granted.
    await q.query(`DO $$ DECLARE g record; t text; BEGIN
      FOR g IN SELECT grantee,privilege_type FROM information_schema.role_table_grants WHERE table_schema='public' AND table_name='homework' AND privilege_type IN ('SELECT','INSERT','UPDATE','DELETE') LOOP
        FOREACH t IN ARRAY ARRAY['homework_lesson','homework_learner','homework_answer'] LOOP
          EXECUTE format('GRANT %s ON TABLE public.%I TO %s',g.privilege_type,t,CASE WHEN g.grantee='PUBLIC' THEN 'PUBLIC' ELSE quote_ident(g.grantee) END);
        END LOOP;
      END LOOP;
    END $$`);
    await refreshBranchReadiness(q);
  }
  async down(q: QueryRunner): Promise<void> {
    const [context] = (await q.query(
      "SELECT NULLIF(current_setting('crm.branch_id',true),'') AS branch",
    )) as { branch: string | null }[];
    if (context.branch)
      throw new Error(
        'Rollback phải chạy ngoài branch context để kiểm tra toàn bộ dữ liệu',
      );
    for (const name of tables) {
      const [row] = (await q.query(
        `SELECT count(*)::int AS count FROM public.${name}`,
      )) as { count: number }[];
      if (row.count)
        throw new Error(
          'Bài tập đã có dữ liệu; cần phương án backup/rollback được duyệt, không tự xóa',
        );
    }
    await q.query(
      'DELETE FROM branch_security.reference_rule WHERE source_table=ANY($1::text[]) OR target_table=ANY($1::text[])',
      [tables],
    );
    await q.query(
      'DELETE FROM branch_security.protected_table WHERE name=ANY($1::text[])',
      [tables],
    );
    for (const name of [...tables].reverse())
      await q.query(`DROP TABLE public.${name}`);
    await refreshBranchReadiness(q);
  }
}
