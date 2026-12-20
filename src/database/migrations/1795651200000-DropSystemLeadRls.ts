import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Lead website giờ nằm ở chi nhánh "Hệ thống" nên RLS theo chi nhánh đã đủ để ẩn với chi nhánh khác;
 * bỏ policy riêng của HideSystemLeadsFromBranches. Giữ hàm next_student_code_number (mã HV toàn hệ thống).
 */
const UNSCOPED = 'branch_security.current_branch() IS NULL';
const SYSTEM_LEAD = `status::text = 'trial' AND created_by IS NULL AND assigned_sale_user_id IS NULL AND note ~ '"source"\\s*:\\s*"Website"'`;

export class DropSystemLeadRls1795651200000 implements MigrationInterface {
  name = 'DropSystemLeadRls1795651200000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(
      'DROP POLICY IF EXISTS system_lead_super_admin_only ON public.student_guardian',
    );
    await q.query(
      'DROP POLICY IF EXISTS system_lead_super_admin_only ON public.student',
    );
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(
      `CREATE POLICY system_lead_super_admin_only ON public.student AS RESTRICTIVE FOR ALL
       USING (${UNSCOPED} OR NOT (${SYSTEM_LEAD}))
       WITH CHECK (${UNSCOPED} OR NOT (${SYSTEM_LEAD}))`,
    );
    await q.query(
      `CREATE POLICY system_lead_super_admin_only ON public.student_guardian AS RESTRICTIVE FOR ALL
       USING (${UNSCOPED} OR EXISTS (SELECT 1 FROM public.student s WHERE s.id = student_guardian.student_id))
       WITH CHECK (${UNSCOPED} OR EXISTS (SELECT 1 FROM public.student s WHERE s.id = student_guardian.student_id))`,
    );
  }
}
