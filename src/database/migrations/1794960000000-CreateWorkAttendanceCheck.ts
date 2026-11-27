import type { MigrationInterface, QueryRunner } from 'typeorm';
import { registerBranchSecurityTables } from '../branch-security-table';
import { refreshBranchReadiness } from '../branch-security';

const table = 'work_attendance_check';

/** Lịch sử từng lần nhân viên tự check-in/check-out (giờ check, lý do lệch giờ, ảnh). */
export class CreateWorkAttendanceCheck1794960000000 implements MigrationInterface {
  name = 'CreateWorkAttendanceCheck1794960000000';
  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE work_attendance_check (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), created_at timestamp NOT NULL DEFAULT now(), updated_at timestamp NOT NULL DEFAULT now(), created_by uuid, updated_by uuid,
      scope_branch_id uuid NOT NULL REFERENCES branch(id),
      check_at timestamptz NOT NULL,
      type varchar NOT NULL CHECK(type IN ('check-in','check-out')),
      assignment_id uuid NOT NULL,
      users_id uuid NOT NULL REFERENCES public."user"(id),
      photo_id uuid REFERENCES file_object(id) ON DELETE SET NULL,
      reason varchar(500),
      description text)`);
    await q.query(
      'CREATE INDEX idx_work_attendance_check_branch_time ON work_attendance_check(scope_branch_id,check_at)',
    );
    await q.query(
      'CREATE INDEX idx_work_attendance_check_assignment ON work_attendance_check(assignment_id)',
    );
    await registerBranchSecurityTables(q, [table]);
    // Cấp cho bảng mới đúng quyền mà các vai trò DB đang có trên file_object.
    await q.query(`DO $$ DECLARE g record; BEGIN
      FOR g IN SELECT grantee,privilege_type FROM information_schema.role_table_grants WHERE table_schema='public' AND table_name='file_object' AND privilege_type IN ('SELECT','INSERT','UPDATE','DELETE') LOOP
        EXECUTE format('GRANT %s ON TABLE public.work_attendance_check TO %s',g.privilege_type,CASE WHEN g.grantee='PUBLIC' THEN 'PUBLIC' ELSE quote_ident(g.grantee) END);
      END LOOP;
    END $$`);
    await refreshBranchReadiness(q);
  }
  async down(q: QueryRunner): Promise<void> {
    if (!q.isTransactionActive)
      throw new Error('Rollback cần transaction độc lập');
    await q.query('SET LOCAL row_security = off');
    await q.query('LOCK TABLE work_attendance_check IN ACCESS EXCLUSIVE MODE');
    const [context] = (await q.query(
      "SELECT NULLIF(current_setting('crm.branch_id',true),'') AS branch",
    )) as { branch: string | null }[];
    if (context.branch)
      throw new Error('Rollback phải chạy ngoài branch context');
    const [row] = (await q.query(
      'SELECT count(*)::int n FROM public.work_attendance_check',
    )) as { n: number }[];
    if (row.n)
      throw new Error(
        'Không rollback được: bảng chấm công đã có dữ liệu, cần backup trước.',
      );
    await q.query(
      'DELETE FROM branch_security.reference_rule WHERE source_table=$1 OR target_table=$1',
      [table],
    );
    await q.query('DELETE FROM branch_security.protected_table WHERE name=$1', [
      table,
    ]);
    await q.query('DROP TABLE public.work_attendance_check');
    await refreshBranchReadiness(q);
  }
}
