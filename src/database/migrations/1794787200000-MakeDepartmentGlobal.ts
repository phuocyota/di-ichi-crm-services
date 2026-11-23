import type { MigrationInterface, QueryRunner } from 'typeorm';
import { applyBranchTableSecurity } from '../branch-security-table';

const ident = (value: string) => '"' + value.replaceAll('"', '""') + '"';

/**
 * Phòng ban tồn tại độc lập, không gắn chi nhánh:
 * 1. Gỡ chủ sở hữu chi nhánh của mọi phòng ban.
 * 2. Gộp các phòng ban trùng tên (không phân biệt hoa thường/khoảng trắng) về một phòng ban giữ lại
 *    (ưu tiên đang hoạt động, rồi tạo sớm nhất); chuyển khóa ngoại (trừ báo cáo cuối ca) và
 *    `content.departmentId` của hồ sơ chờ HRM sang phòng ban giữ lại, rồi xóa bản trùng. Báo cáo cuối
 *    ca không bị sửa: bản trùng còn được báo cáo tham chiếu được giữ lại ở trạng thái ngừng hoạt động.
 * 3. Khóa `scope_branch_id` luôn NULL, đổi RLS sang danh mục dùng chung (chỉ ghi ngoài phạm vi chi nhánh).
 * 4. Gỡ quyền `workShift.department.manage` khỏi `hr_scheduler`: chỉ super_hrm sửa phòng ban.
 * Nhân sự, mẫu và báo cáo cuối ca vẫn thuộc chi nhánh của mình và tham chiếu phòng ban dùng chung.
 */
export class MakeDepartmentGlobal1794787200000 implements MigrationInterface {
  name = 'MakeDepartmentGlobal1794787200000';
  async up(q: QueryRunner): Promise<void> {
    await this.assertUnscoped(q);
    await q.query('UPDATE public.department SET scope_branch_id=NULL');
    await this.mergeDuplicates(q);
    await q.query(
      'ALTER TABLE public.department ADD CONSTRAINT ck_department_global CHECK (scope_branch_id IS NULL)',
    );
    await applyBranchTableSecurity(q, 'department');
    await q.query(
      `DELETE FROM public.role_permission rp USING public.role r, public.permission p
       WHERE rp.role_id=r.id AND rp.permission_id=p.id
         AND r.code='hr_scheduler' AND p.code='workShift.department.manage'`,
    );
  }

  private async mergeDuplicates(q: QueryRunner) {
    await q.query('DROP TABLE IF EXISTS pg_temp.department_merge');
    await q.query(`CREATE TEMP TABLE department_merge AS
      SELECT id AS duplicate_id, canonical_id FROM (
        SELECT id, first_value(id) OVER (
          PARTITION BY lower(regexp_replace(btrim(name),'\\s+',' ','g'))
          ORDER BY (lower(btrim(status))='active') DESC, created_at, id
        ) AS canonical_id FROM public.department
      ) d WHERE id<>canonical_id`);
    const references = (await q.query(
      `SELECT s.relname AS source_table, a.attname AS source_column
       FROM pg_constraint fk JOIN pg_class s ON s.oid=fk.conrelid
       JOIN pg_attribute a ON a.attrelid=s.oid AND a.attnum=fk.conkey[1]
       WHERE fk.contype='f' AND fk.confrelid='public.department'::regclass
         AND array_length(fk.conkey,1)=1`,
    )) as { source_table: string; source_column: string }[];
    // Báo cáo cuối ca giữ nguyên phòng ban đã chốt: không sửa bảng shift_report*.
    const frozen = references.filter((r) =>
      r.source_table.startsWith('shift_report'),
    );
    for (const { source_table, source_column } of references.filter(
      (r) => !frozen.includes(r),
    ))
      await q.query(
        `UPDATE public.${ident(source_table)} s SET ${ident(source_column)}=m.canonical_id
         FROM department_merge m WHERE s.${ident(source_column)}=m.duplicate_id`,
      );
    // Hồ sơ nhân viên chờ của HRM lưu phòng ban trong JSON, không có khóa ngoại.
    for (const table of ['crm_workspace_record', 'portal_record']) {
      const [exists] = (await q.query(
        `SELECT to_regclass('public.'||quote_ident($1)) IS NOT NULL AS present`,
        [table],
      )) as { present: boolean }[];
      if (!exists?.present) continue;
      await q.query(
        `UPDATE public.${ident(table)} r
         SET content=jsonb_set(r.content,'{departmentId}',to_jsonb(m.canonical_id::text))
         FROM department_merge m WHERE r.content->>'departmentId'=m.duplicate_id::text`,
      );
    }
    // Bản trùng còn được báo cáo cuối ca tham chiếu: giữ lại nhưng ngừng hoạt động để không chọn mới.
    const kept = frozen.map(
      ({ source_table, source_column }) =>
        `EXISTS(SELECT 1 FROM public.${ident(source_table)} s WHERE s.${ident(source_column)}=d.id)`,
    );
    const referenced = kept.length ? kept.join(' OR ') : 'false';
    await q.query(
      `UPDATE public.department d SET status='inactive' FROM department_merge m
       WHERE d.id=m.duplicate_id AND (${referenced})`,
    );
    await q.query(
      `DELETE FROM public.department d USING department_merge m
       WHERE d.id=m.duplicate_id AND NOT (${referenced})`,
    );
    await q.query('DROP TABLE department_merge');
  }

  async down(q: QueryRunner): Promise<void> {
    await this.assertUnscoped(q);
    await q.query(
      'ALTER TABLE public.department DROP CONSTRAINT IF EXISTS ck_department_global',
    );
    // Chỉ khôi phục ràng buộc/policy theo chi nhánh. Không tách lại phòng ban đã gộp, không khôi phục
    // chủ sở hữu chi nhánh cũ và quyền `workShift.department.manage` của hr_scheduler.
    const own = 'scope_branch_id=branch_security.current_branch()';
    const unscoped = 'branch_security.current_branch() IS NULL';
    for (const action of ['read', 'insert', 'update', 'delete'])
      await q.query(
        `DROP POLICY IF EXISTS branch_${action} ON public.department`,
      );
    await q.query(
      `CREATE POLICY branch_read ON public.department FOR SELECT USING (${unscoped} OR (${own}))`,
    );
    await q.query(
      `CREATE POLICY branch_insert ON public.department FOR INSERT WITH CHECK (${unscoped} OR (${own}))`,
    );
    await q.query(
      `CREATE POLICY branch_update ON public.department FOR UPDATE USING (${unscoped} OR (${own})) WITH CHECK (${unscoped} OR (${own}))`,
    );
    await q.query(
      `CREATE POLICY branch_delete ON public.department FOR DELETE USING (${unscoped} OR (${own}))`,
    );
  }
  private async assertUnscoped(q: QueryRunner) {
    const [scope] = (await q.query(
      `SELECT NULLIF(current_setting('crm.branch_id',true),'') IS NOT NULL AS scoped`,
    )) as { scoped: boolean }[];
    if (scope?.scoped)
      throw new Error(
        'MakeDepartmentGlobal migration requires an unscoped migration connection',
      );
  }
}
