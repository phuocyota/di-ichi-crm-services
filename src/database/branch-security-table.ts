import type { SqlRunner } from './branch-security';

const ident = (value: string) => '"' + value.replaceAll('"', '""') + '"';

/**
 * Danh mục dùng chung, không thuộc chi nhánh nào: mọi chi nhánh đọc được, bản ghi luôn có
 * `scope_branch_id IS NULL`. Chỉ kết nối ngoài phạm vi chi nhánh (super_hrm, migration) được ghi;
 * ứng dụng kiểm tra thêm vai trò (`DepartmentService.assertCanManage`).
 */
export const GLOBAL_CATALOG_TABLES = ['department'];

// Dùng chung đúng policy hiện hữu cho bootstrap và đăng ký bảng incremental.
export async function applyBranchTableSecurity(q: SqlRunner, name: string) {
  const table = `public.${ident(name)}`;
  if (GLOBAL_CATALOG_TABLES.includes(name))
    return applyGlobalCatalogSecurity(q, table);
  const own =
    name === 'branch'
      ? 'id=branch_security.current_branch()'
      : 'scope_branch_id=branch_security.current_branch()';
  const shared = ['permission', 'role', 'role_permission'].includes(name);
  // Vai trò toàn cục mà mọi chi nhánh được đọc/gán (hr_scheduler: nhân sự phân lịch trên HRM).
  const globalRead = shared
    ? ` OR (scope_branch_id IS NULL${name === 'role' ? " AND lower(trim(code)) IN ('teacher','student','branch_admin','hr_scheduler','work_shift_employee')" : name === 'role_permission' ? ' AND EXISTS(SELECT 1 FROM public.role r WHERE r.id=role_id)' : ''})`
    : '';
  await q.query(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY`);
  await q.query(`ALTER TABLE ${table} FORCE ROW LEVEL SECURITY`);
  for (const action of ['read', 'insert', 'update', 'delete'])
    await q.query(
      `DROP POLICY IF EXISTS ${ident('branch_' + action)} ON ${table}`,
    );
  await q.query(
    `CREATE POLICY branch_read ON ${table} FOR SELECT USING (branch_security.current_branch() IS NULL OR (${own})${globalRead})`,
  );
  const writable = name === 'permission' || name === 'branch' ? 'false' : own;
  await q.query(
    `CREATE POLICY branch_insert ON ${table} FOR INSERT WITH CHECK (branch_security.current_branch() IS NULL OR (${writable}))`,
  );
  await q.query(
    `CREATE POLICY branch_update ON ${table} FOR UPDATE USING (branch_security.current_branch() IS NULL OR (${own})) WITH CHECK (branch_security.current_branch() IS NULL OR (${name === 'permission' ? 'false' : own}))`,
  );
  await q.query(
    `CREATE POLICY branch_delete ON ${table} FOR DELETE USING (branch_security.current_branch() IS NULL OR (${name === 'permission' ? 'false' : own}))`,
  );
}

async function applyGlobalCatalogSecurity(q: SqlRunner, table: string) {
  // FORCE RLS áp dụng cả cho chủ bảng; CHECK `ck_department_global` khóa dữ liệu luôn NULL.
  const unscoped = 'branch_security.current_branch() IS NULL';
  const read = `${unscoped} OR scope_branch_id IS NULL`;
  await q.query(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY`);
  await q.query(`ALTER TABLE ${table} FORCE ROW LEVEL SECURITY`);
  for (const action of ['read', 'insert', 'update', 'delete'])
    await q.query(
      `DROP POLICY IF EXISTS ${ident('branch_' + action)} ON ${table}`,
    );
  await q.query(
    `CREATE POLICY branch_read ON ${table} FOR SELECT USING (${read})`,
  );
  await q.query(
    `CREATE POLICY branch_insert ON ${table} FOR INSERT WITH CHECK (${unscoped})`,
  );
  await q.query(
    `CREATE POLICY branch_update ON ${table} FOR UPDATE USING (${unscoped}) WITH CHECK (${unscoped})`,
  );
  await q.query(
    `CREATE POLICY branch_delete ON ${table} FOR DELETE USING (${unscoped})`,
  );
}

export async function registerBranchSecurityTables(
  q: SqlRunner,
  names: string[],
) {
  const tables = [...new Set(names)];
  const [installed] = (await q.query(
    `SELECT to_regprocedure('branch_security.current_branch()') IS NOT NULL
        AND to_regprocedure('branch_security.ready()') IS NOT NULL AS ready`,
  )) as { ready: boolean }[];
  if (!installed?.ready)
    throw new Error(
      'Branch security must be installed before registering tables',
    );
  const registered = (await q.query(
    'SELECT name FROM branch_security.protected_table',
  )) as { name: string }[];
  const protectedNames = new Set([...registered.map((r) => r.name), ...tables]);
  const fks = (await q.query(
    `SELECT s.relname source_table, a.attname source_column, t.relname target_table,
            b.attname target_column, array_length(f.conkey,1) width
     FROM pg_constraint f JOIN pg_class s ON s.oid=f.conrelid JOIN pg_class t ON t.oid=f.confrelid
     JOIN pg_attribute a ON a.attrelid=s.oid AND a.attnum=f.conkey[1]
     JOIN pg_attribute b ON b.attrelid=t.oid AND b.attnum=f.confkey[1]
     WHERE f.contype='f' AND f.connamespace='public'::regnamespace AND s.relname=ANY($1::text[])`,
    [tables],
  )) as {
    source_table: string;
    source_column: string;
    target_table: string;
    target_column: string;
    width: number;
  }[];
  for (const fk of fks) {
    if (fk.width !== 1)
      throw new Error(
        'Composite foreign keys need an explicit branch ownership rule',
      );
    if (!protectedNames.has(fk.target_table))
      throw new Error(`Unprotected foreign key target: ${fk.target_table}`);
  }
  // Kiểm tra toàn bộ trước khi ghi registry; không rebuild hoặc backfill bảng cũ.
  for (const name of tables) {
    const [table] = (await q.query(
      `SELECT EXISTS(SELECT 1 FROM pg_class c WHERE c.oid=to_regclass('public.'||quote_ident($1)) AND c.relkind IN ('r','p')) AS present`,
      [name],
    )) as { present: boolean }[];
    if (!table?.present)
      throw new Error(`Missing table for branch security: ${name}`);
    const extra = (await q.query(
      `SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename=$1 AND policyname NOT IN ('branch_read','branch_insert','branch_update','branch_delete')`,
      [name],
    )) as unknown[];
    if (extra.length) throw new Error(`Unexpected policies on ${name}`);
  }
  for (const name of tables) {
    await q.query(
      'INSERT INTO branch_security.protected_table(name) VALUES($1) ON CONFLICT DO NOTHING',
      [name],
    );
    await q.query(
      `CREATE INDEX IF NOT EXISTS ${ident('idx_' + name + '_branch_scope')} ON public.${ident(name)}(scope_branch_id)`,
    );
    await applyBranchTableSecurity(q, name);
  }
  for (const fk of fks.filter((fk) => fk.source_column !== 'scope_branch_id'))
    await q.query(
      `INSERT INTO branch_security.reference_rule(source_table,source_column,target_table,target_column) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING`,
      [fk.source_table, fk.source_column, fk.target_table, fk.target_column],
    );
  for (const name of tables)
    await q.query(
      `INSERT INTO branch_security.reference_rule(source_table,source_column,target_table,mode)
       SELECT $1::text,'created_by','user','hint' WHERE EXISTS(
         SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name=$1::text AND column_name='created_by'
       ) ON CONFLICT DO NOTHING`,
      [name],
    );
}
