import type { SqlRunner } from './branch-security';

// DR-01: chỉ các bảng của migration sau RLS này mới được phép chưa tồn tại.
const DEFERRED_TABLES = [
  'shift_report_template',
  'shift_report',
  'shift_report_revision',
];
const FOUNDATION_MIGRATION = 'AddShiftReportFoundation1793836800000';

export async function resolveBranchSecurityBootstrapTables(
  q: SqlRunner,
  names: string[],
): Promise<string[]> {
  const rows = (await q.query(
    `SELECT name, EXISTS (
       SELECT 1 FROM pg_class c
       WHERE c.oid=to_regclass('public.'||quote_ident(name)) AND c.relkind IN ('r','p')
     ) AS present FROM unnest($1::text[]) AS candidate(name)`,
    [names],
  )) as { name: string; present: boolean }[];
  const present = new Set(rows.filter((r) => r.present).map((r) => r.name));
  const missing = names.filter((name) => !present.has(name));
  if (!missing.length) return names;
  const unexpected = missing.filter((name) => !DEFERRED_TABLES.includes(name));
  if (unexpected.length)
    throw new Error(
      `Missing legacy tables for branch security: ${unexpected.join(', ')}`,
    );
  if (
    !DEFERRED_TABLES.every((name) => names.includes(name)) ||
    DEFERRED_TABLES.some((name) => present.has(name))
  )
    throw new Error(
      'Incomplete Shift Report schema during branch security bootstrap',
    );

  const [state] = (await q.query(
    `SELECT to_regclass('public.migrations') IS NOT NULL AS ledger,
            to_regclass('branch_security.protected_table') IS NOT NULL AS registry`,
  )) as { ledger: boolean; registry: boolean }[];
  if (state.ledger) {
    const applied = (await q.query(
      'SELECT 1 FROM public.migrations WHERE name=$1 LIMIT 1',
      [FOUNDATION_MIGRATION],
    )) as unknown[];
    if (applied.length)
      throw new Error('Applied Shift Report migration has missing tables');
  }
  if (state.registry) {
    const registered = (await q.query(
      'SELECT name FROM branch_security.protected_table WHERE name=ANY($1::text[])',
      [DEFERRED_TABLES],
    )) as unknown[];
    if (registered.length)
      throw new Error('Protected Shift Report tables are missing');
  }
  // Không giảm coverage ở runtime: migration feature phải đăng ký đủ ba bảng sau đó.
  return names.filter((name) => present.has(name));
}
