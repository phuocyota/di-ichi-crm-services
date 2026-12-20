import type { MigrationInterface, QueryRunner } from 'typeorm';
import { refreshBranchReadiness } from '../branch-security';

/**
 * branch_security.ready() từng đòi mỗi bảng được bảo vệ có đúng 4 policy, nên policy RESTRICTIVE
 * `system_lead_super_admin_only` (HideSystemLeadsFromBranches) làm ready() = false và mọi request
 * theo chi nhánh bị 403. Policy RESTRICTIVE chỉ thu hẹp quyền nên được phép; policy PERMISSIVE lạ vẫn bị chặn.
 */
export class AllowRestrictiveBranchPolicies1795564800000 implements MigrationInterface {
  name = 'AllowRestrictiveBranchPolicies1795564800000';

  async up(q: QueryRunner): Promise<void> {
    await refreshBranchReadiness(q);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`CREATE OR REPLACE FUNCTION branch_security.ready() RETURNS boolean LANGUAGE sql STABLE AS $$
    SELECT NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname=current_user AND (rolsuper OR rolbypassrls))
      AND EXISTS(SELECT 1 FROM branch_security.protected_table)
      AND NOT EXISTS(SELECT 1 FROM branch_security.protected_table t LEFT JOIN pg_class c ON c.oid=to_regclass('public.'||quote_ident(t.name)) WHERE c.oid IS NULL OR NOT c.relrowsecurity OR NOT c.relforcerowsecurity)
      AND NOT EXISTS(SELECT 1 FROM branch_security.protected_table t WHERE (SELECT count(*) FROM pg_policies p WHERE p.schemaname='public' AND p.tablename=t.name AND p.policyname IN ('branch_read','branch_insert','branch_update','branch_delete'))<>4)
      AND NOT EXISTS(SELECT 1 FROM branch_security.protected_table t WHERE (SELECT count(*) FROM pg_policies p WHERE p.schemaname='public' AND p.tablename=t.name)<>4)
      AND NOT EXISTS(SELECT 1 FROM pg_trigger g JOIN branch_security.protected_table t ON g.tgrelid=to_regclass('public.'||quote_ident(t.name)) WHERE NOT g.tgisinternal)
  $$`);
  }
}
