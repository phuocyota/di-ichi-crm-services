import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Lead "Hệ thống" (phụ huynh tự đăng ký trên website: không người tạo, chưa gán Sale, nguồn Website)
 * chỉ super admin thấy. Phiên theo chi nhánh không đọc/sửa được các lead này và người giám hộ của chúng
 * cho tới khi super admin gán Sale. Thêm hàm lấy số mã HV kế tiếp trên mọi chi nhánh vì RLS che bớt dòng.
 */
const UNSCOPED = 'branch_security.current_branch() IS NULL';
const SYSTEM_LEAD = `status::text = 'trial' AND created_by IS NULL AND assigned_sale_user_id IS NULL AND note ~ '"source"\\s*:\\s*"Website"'`;

export class HideSystemLeadsFromBranches1795478400000 implements MigrationInterface {
  name = 'HideSystemLeadsFromBranches1795478400000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(
      `CREATE POLICY system_lead_super_admin_only ON public.student AS RESTRICTIVE FOR ALL
       USING (${UNSCOPED} OR NOT (${SYSTEM_LEAD}))
       WITH CHECK (${UNSCOPED} OR NOT (${SYSTEM_LEAD}))`,
    );
    // Người giám hộ chỉ hiện khi học viên của họ hiện (truy vấn con cũng chịu RLS của student).
    await q.query(
      `CREATE POLICY system_lead_super_admin_only ON public.student_guardian AS RESTRICTIVE FOR ALL
       USING (${UNSCOPED} OR EXISTS (SELECT 1 FROM public.student s WHERE s.id = student_guardian.student_id))
       WITH CHECK (${UNSCOPED} OR EXISTS (SELECT 1 FROM public.student s WHERE s.id = student_guardian.student_id))`,
    );
    await q.query(`
      CREATE OR REPLACE FUNCTION branch_security.next_student_code_number()
      RETURNS bigint LANGUAGE plpgsql VOLATILE
      AS $fn$
      DECLARE
        previous text := current_setting('crm.branch_id', true);
        next_number bigint;
      BEGIN
        -- Bỏ phạm vi chi nhánh chỉ cho truy vấn này rồi trả lại ngay
        -- (mệnh đề SET của hàm cần quyền superuser với biến tùy biến trên PG16).
        PERFORM set_config('crm.branch_id', '', true);
        SELECT COALESCE(MAX(CAST(SUBSTRING(code FROM 3) AS bigint)), 0) + 1
          INTO next_number
          FROM public.student
         WHERE code ~ '^HV[0-9]+$';
        PERFORM set_config('crm.branch_id', COALESCE(previous, ''), true);
        RETURN next_number;
      END
      $fn$`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(
      'DROP FUNCTION IF EXISTS branch_security.next_student_code_number()',
    );
    await q.query(
      'DROP POLICY IF EXISTS system_lead_super_admin_only ON public.student_guardian',
    );
    await q.query(
      'DROP POLICY IF EXISTS system_lead_super_admin_only ON public.student',
    );
  }
}
