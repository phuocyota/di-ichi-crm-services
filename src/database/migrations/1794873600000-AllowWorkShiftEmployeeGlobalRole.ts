import type { MigrationInterface, QueryRunner } from 'typeorm';
import { applyBranchTableSecurity } from '../branch-security-table';

/** Cho phép request trong phạm vi chi nhánh đọc vai trò dùng chung để cấp quyền chấm công. */
export class AllowWorkShiftEmployeeGlobalRole1794873600000 implements MigrationInterface {
  name = 'AllowWorkShiftEmployeeGlobalRole1794873600000';

  async up(q: QueryRunner): Promise<void> {
    await applyBranchTableSecurity(q, 'role');
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query('DROP POLICY IF EXISTS branch_read ON public.role');
    await q.query(
      `CREATE POLICY branch_read ON public.role FOR SELECT USING (
        branch_security.current_branch() IS NULL
        OR scope_branch_id = branch_security.current_branch()
        OR (scope_branch_id IS NULL AND lower(trim(code)) IN ('teacher','student','branch_admin','hr_scheduler'))
      )`,
    );
  }
}
