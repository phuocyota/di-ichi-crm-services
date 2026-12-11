import type { MigrationInterface, QueryRunner } from 'typeorm';
import { registerBranchSecurityTables } from '../branch-security-table';
import { refreshBranchReadiness } from '../branch-security';

const table = 'classroom_live_state';

/**
 * Trạng thái công cụ lớp học trực tuyến (đồng hồ, xúc xắc, vòng quay, chia nhóm), một dòng mỗi buổi.
 * Dữ liệu chỉ có giá trị trong phiên học nên rollback được phép xóa bảng.
 */
export class AddClassroomLiveState1795392000000 implements MigrationInterface {
  name = 'AddClassroomLiveState1795392000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE classroom_live_state (
      id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
      created_at timestamp NOT NULL DEFAULT now(), updated_at timestamp NOT NULL DEFAULT now(),
      created_by uuid, updated_by uuid,
      scope_branch_id uuid REFERENCES branch(id),
      schedule_id uuid NOT NULL REFERENCES schedule(id) ON DELETE CASCADE,
      session_key varchar(200) NOT NULL DEFAULT '',
      settings jsonb NOT NULL DEFAULT '{}',
      activity jsonb, breakout jsonb,
      version integer NOT NULL DEFAULT 0,
      CONSTRAINT uq_classroom_live_state_schedule UNIQUE(schedule_id))`);
    await registerBranchSecurityTables(q, [table]);
    // Cấp cho bảng mới đúng quyền mà các vai trò DB đang có trên schedule.
    await q.query(`DO $$ DECLARE g record; BEGIN
      FOR g IN SELECT grantee,privilege_type FROM information_schema.role_table_grants WHERE table_schema='public' AND table_name='schedule' AND privilege_type IN ('SELECT','INSERT','UPDATE','DELETE') LOOP
        EXECUTE format('GRANT %s ON TABLE public.classroom_live_state TO %s',g.privilege_type,CASE WHEN g.grantee='PUBLIC' THEN 'PUBLIC' ELSE quote_ident(g.grantee) END);
      END LOOP;
    END $$`);
    await refreshBranchReadiness(q);
  }

  async down(q: QueryRunner): Promise<void> {
    if (!q.isTransactionActive)
      throw new Error('Rollback cần transaction độc lập');
    const [context] = (await q.query(
      "SELECT NULLIF(current_setting('crm.branch_id',true),'') AS branch",
    )) as { branch: string | null }[];
    if (context.branch)
      throw new Error('Rollback phải chạy ngoài branch context');
    await q.query(
      'DELETE FROM branch_security.reference_rule WHERE source_table=$1 OR target_table=$1',
      [table],
    );
    await q.query('DELETE FROM branch_security.protected_table WHERE name=$1', [
      table,
    ]);
    await q.query('DROP TABLE public.classroom_live_state');
    await refreshBranchReadiness(q);
  }
}
