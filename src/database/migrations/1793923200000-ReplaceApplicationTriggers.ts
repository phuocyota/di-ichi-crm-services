import type { MigrationInterface, QueryRunner } from 'typeorm';
import { applyBranchTableSecurity } from '../branch-security-table';
import { refreshBranchReadiness } from '../branch-security';

const known = new Set([
  'branch_scope_write',
  'branch_scope_delete',
  'shift_report_template_immutable',
  'shift_report_header_immutable',
  'shift_report_revision_immutable',
  'shift_report_consistency',
  'shift_report_revision_consistency',
]);
const ident = (value: string) => '"' + value.replaceAll('"', '""') + '"';

/** Upgrade existing databases; internal FK/constraint triggers are never removed. */
export class ReplaceApplicationTriggers1793923200000 implements MigrationInterface {
  name = 'ReplaceApplicationTriggers1793923200000';
  async up(q: QueryRunner): Promise<void> {
    const tables = (await q.query(
      'SELECT name FROM branch_security.protected_table',
    )) as { name: string }[];
    const protectedNames = new Set(tables.map((t) => t.name));
    const triggers = (await q.query(
      `SELECT c.relname table_name,t.tgname trigger_name FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND NOT t.tgisinternal`,
    )) as { table_name: string; trigger_name: string }[];
    // Never silently remove an unknown business rule without a code equivalent.
    for (const t of triggers)
      if (!known.has(t.trigger_name) || !protectedNames.has(t.table_name))
        throw new Error(
          `Unmapped application trigger: ${t.table_name}.${t.trigger_name}`,
        );
    for (const t of triggers)
      await q.query(
        `DROP TRIGGER ${ident(t.trigger_name)} ON public.${ident(t.table_name)}`,
      );
    for (const name of ['enforce_write', 'enforce_delete'])
      await q.query(`DROP FUNCTION IF EXISTS branch_security.${name}()`);
    for (const name of [
      'shift_report_template_guard',
      'shift_report_header_guard',
      'shift_report_revision_guard',
      'shift_report_check_consistency',
    ])
      await q.query(`DROP FUNCTION IF EXISTS public.${name}()`);
    for (const { name } of tables) await applyBranchTableSecurity(q, name);
    await refreshBranchReadiness(q);
  }
  down(): Promise<void> {
    return Promise.reject(
      new Error(
        'Application guards require trigger-free policies; roll back code and database together using a reviewed backup',
      ),
    );
  }
}
