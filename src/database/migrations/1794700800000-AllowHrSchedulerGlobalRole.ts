import type { MigrationInterface, QueryRunner } from 'typeorm';
import { applyBranchTableSecurity } from '../branch-security-table';

/**
 * Vai trò toàn cục `hr_scheduler` (nhân sự phân lịch trên HRM) phải đọc được trong request có phạm vi
 * chi nhánh, để kiểm tra quyền `workShift.assign` và để admin gán vai trò trong Cài đặt hệ thống.
 * Vai trò và quyền được seed khi khởi động (`PermissionSeedService`).
 */
export class AllowHrSchedulerGlobalRole1794700800000 implements MigrationInterface {
  name = 'AllowHrSchedulerGlobalRole1794700800000';
  async up(q: QueryRunner): Promise<void> {
    await q.query(
      `UPDATE public.role SET scope_branch_id=NULL WHERE code='hr_scheduler'`,
    );
    await q.query(
      `UPDATE public.role_permission rp SET scope_branch_id=NULL FROM public.role r WHERE rp.role_id=r.id AND r.code='hr_scheduler'`,
    );
    await applyBranchTableSecurity(q, 'role');
  }
  async down(q: QueryRunner): Promise<void> {
    // Khôi phục policy đọc vai trò toàn cục như trước migration này.
    await q.query('DROP POLICY IF EXISTS branch_read ON public.role');
    await q.query(
      `CREATE POLICY branch_read ON public.role FOR SELECT USING (branch_security.current_branch() IS NULL OR (scope_branch_id=branch_security.current_branch()) OR (scope_branch_id IS NULL AND lower(trim(code)) IN ('teacher','student','branch_admin')))`,
    );
  }
}
