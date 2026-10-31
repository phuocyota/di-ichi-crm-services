// PostgreSQL policies are deliberately independent of ORM query builders: raw SQL
// dashboards, counts, bulk operations and nested transactions get the same scope.
import { randomUUID } from 'node:crypto';
export interface SqlRunner {
  query(sql: string, parameters?: unknown[]): Promise<unknown>;
}
const ident = (value: string) => '"' + value.replaceAll('"', '""') + '"';
const changedRows = (rows: unknown): number => {
  if (!Array.isArray(rows)) throw new Error('Unexpected UPDATE response');
  const first: unknown = rows[0],
    count: unknown = rows[1];
  return Array.isArray(first) && typeof count === 'number'
    ? count
    : rows.length;
};

export async function installBranchSecurity(q: SqlRunner, names: string[]) {
  const tables = [...new Set(names)].sort();
  if (!tables.includes('branch')) throw new Error('Missing branch entity');
  const composite = (await q.query(
    `SELECT c.conname FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid WHERE c.contype='f' AND c.connamespace='public'::regnamespace AND t.relname=ANY($1::text[]) AND array_length(c.conkey,1)<>1`,
    [tables],
  )) as unknown[];
  if (composite.length)
    throw new Error(
      'Composite foreign keys need an explicit branch ownership rule',
    );
  await q.query(`CREATE SCHEMA IF NOT EXISTS branch_security`);
  await q.query(
    `CREATE TABLE IF NOT EXISTS branch_security.protected_table (name text PRIMARY KEY)`,
  );
  await q.query(`CREATE TABLE IF NOT EXISTS branch_security.reference_rule (
    source_table text NOT NULL, source_column text NOT NULL, target_table text NOT NULL,
    target_column text NOT NULL DEFAULT 'id', json_key text NOT NULL DEFAULT '',
    mode text NOT NULL DEFAULT 'enforce',
    PRIMARY KEY(source_table,source_column,target_table,json_key))`);
  await q.query(`DELETE FROM branch_security.reference_rule`);
  await q.query(`DELETE FROM branch_security.protected_table`);
  for (const t of tables) {
    const existingPolicies = (await q.query(
      `SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename=$1 AND policyname NOT IN ('branch_read','branch_insert','branch_update','branch_delete')`,
      [t],
    )) as unknown[];
    if (existingPolicies.length)
      throw new Error(
        `Existing RLS policies on ${t} require review; refusing to combine permissive policies`,
      );
    await q.query(`INSERT INTO branch_security.protected_table VALUES ($1)`, [
      t,
    ]);
    await q.query(
      `ALTER TABLE public.${ident(t)} ADD COLUMN IF NOT EXISTS scope_branch_id uuid`,
    );
    await q.query(
      `CREATE INDEX IF NOT EXISTS ${ident('idx_' + t + '_branch_scope')} ON public.${ident(t)}(scope_branch_id)`,
    );
  }
  const foreignKeys =
    (await q.query(`SELECT s.relname AS source_table,a.attname AS source_column,
    t.relname AS target_table,b.attname AS target_column
    FROM pg_constraint fk JOIN pg_class s ON s.oid=fk.conrelid JOIN pg_class t ON t.oid=fk.confrelid
    JOIN pg_attribute a ON a.attrelid=s.oid AND a.attnum=fk.conkey[1]
    JOIN pg_attribute b ON b.attrelid=t.oid AND b.attnum=fk.confkey[1]
    WHERE fk.contype='f' AND fk.connamespace='public'::regnamespace
    AND array_length(fk.conkey,1)=1 AND a.attname<>'scope_branch_id'`)) as Array<{
      source_table: string;
      source_column: string;
      target_table: string;
      target_column: string;
    }>;
  const rule = async (
    source: string,
    column: string,
    target: string,
    key = '',
    mode = 'enforce',
    targetColumn = 'id',
  ) => {
    if (tables.includes(source) && tables.includes(target))
      await q.query(
        `INSERT INTO branch_security.reference_rule(source_table,source_column,target_table,target_column,json_key,mode) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING`,
        [source, column, target, targetColumn, key, mode],
      );
  };
  for (const fk of foreignKeys) {
    if (tables.includes(fk.source_table) && !tables.includes(fk.target_table))
      throw new Error(`Unprotected foreign key target: ${fk.target_table}`);
    await rule(
      fk.source_table,
      fk.source_column,
      fk.target_table,
      '',
      'enforce',
      fk.target_column,
    );
  }
  const columns = (await q.query(
    `SELECT table_name,column_name FROM information_schema.columns WHERE table_schema='public'`,
  )) as Array<{ table_name: string; column_name: string }>;
  for (const t of tables)
    for (const column of ['created_by', 'uploaded_by', 'actor_user_id'])
      if (columns.some((c) => c.table_name === t && c.column_name === column))
        await rule(t, column, 'user', '', 'hint');
  const jsonRefs: Record<string, string> = {
    branchId: 'branch',
    classId: 'class',
    courseId: 'course',
    studentId: 'student',
    guardianId: 'student_guardian',
    staffId: 'staff',
    userId: 'user',
    accountId: 'user',
    scheduleId: 'schedule',
    fileId: 'file_object',
    transactionId: 'finance_transaction',
  };
  for (const t of ['crm_workspace_record', 'portal_record'])
    for (const [key, target] of Object.entries(jsonRefs))
      await rule(t, 'content', target, key);

  // First seed explicit ownership. Nullable ownership never means "all branches".
  await q.query(`UPDATE public.branch SET scope_branch_id=id`);
  for (const t of tables)
    if (
      t !== 'branch' &&
      columns.some((c) => c.table_name === t && c.column_name === 'branch_id')
    )
      await q.query(
        `UPDATE public.${ident(t)} SET scope_branch_id=branch_id WHERE scope_branch_id IS NULL${t === 'staff' ? " AND upper(regexp_replace(trim(type),'[[:space:]-]+','_','g'))<>'SUPER_ADMIN'" : ''}`,
      );
  const refs = (await q.query(
    `SELECT * FROM branch_security.reference_rule ORDER BY (mode='hint'),source_table`,
  )) as Array<{
    source_table: string;
    source_column: string;
    target_table: string;
    target_column: string;
    json_key: string;
    mode: string;
  }>;
  // Repeated propagation handles chains: branch -> room -> class -> course -> children.
  for (let pass = 0; pass < tables.length; pass++) {
    let changed = 0;
    for (const r of refs) {
      const expression = r.json_key
        ? `s.${ident(r.source_column)}->>${"'" + r.json_key + "'"}`
        : `s.${ident(r.source_column)}::text`;
      const skipCanonical =
        r.source_table === 'role'
          ? ` AND s.code NOT IN ('super_admin','branch_admin','teacher','student')`
          : r.source_table === 'staff'
            ? ` AND upper(regexp_replace(trim(s.type),'[[:space:]-]+','_','g'))<>'SUPER_ADMIN'`
            : r.source_table === 'user'
              ? ` AND NOT EXISTS(SELECT 1 FROM public.staff st WHERE st.id=s.staff_id AND upper(regexp_replace(trim(st.type),'[[:space:]-]+','_','g'))='SUPER_ADMIN')`
              : '';
      const rows = (await q.query(
        `UPDATE public.${ident(r.source_table)} s SET scope_branch_id=p.scope_branch_id FROM public.${ident(r.target_table)} p WHERE s.scope_branch_id IS NULL AND p.scope_branch_id IS NOT NULL AND ${expression}=p.${ident(r.target_column)}::text${skipCanonical} RETURNING s.id`,
      )) as unknown[];
      changed += changedRows(rows);
    }
    // Class and shared catalogs have reverse relationships in the legacy schema.
    for (const [child, col, parent] of refs
      .filter(
        (r) =>
          r.mode === 'enforce' &&
          !r.json_key &&
          r.target_column === 'id' &&
          r.target_table !== 'permission',
      )
      .map((r) => [r.source_table, r.source_column, r.target_table])) {
      if (
        !tables.includes(child) ||
        !tables.includes(parent) ||
        !columns.some((c) => c.table_name === child && c.column_name === col)
      )
        continue;
      const skipCanonical =
        parent === 'role'
          ? ` AND p.code NOT IN ('super_admin','branch_admin','teacher','student')`
          : parent === 'staff'
            ? ` AND upper(regexp_replace(trim(p.type),'[[:space:]-]+','_','g'))<>'SUPER_ADMIN'`
            : parent === 'user'
              ? ` AND NOT EXISTS(SELECT 1 FROM public.staff st WHERE st.id=p.staff_id AND upper(regexp_replace(trim(st.type),'[[:space:]-]+','_','g'))='SUPER_ADMIN')`
              : '';
      const rows = (await q.query(
        `UPDATE public.${ident(parent)} p SET scope_branch_id=src.branch FROM (SELECT ${ident(col)} AS id,min(scope_branch_id::text)::uuid AS branch FROM public.${ident(child)} WHERE scope_branch_id IS NOT NULL GROUP BY ${ident(col)} HAVING count(DISTINCT scope_branch_id)=1) src WHERE p.id=src.id AND p.scope_branch_id IS NULL${skipCanonical} RETURNING p.id`,
      )) as unknown[];
      changed += changedRows(rows);
    }
    if (!changed) break;
  }
  // Never silently pick one tenant for pre-existing cross-branch relationships.
  for (const r of refs.filter((r) => r.mode === 'enforce')) {
    const expr = r.json_key
      ? `s.${ident(r.source_column)}->>'${r.json_key}'`
      : `s.${ident(r.source_column)}::text`;
    const conflicts = (await q.query(
      `SELECT s.id FROM public.${ident(r.source_table)} s JOIN public.${ident(r.target_table)} p ON ${expr}=p.${ident(r.target_column)}::text WHERE s.scope_branch_id IS NOT NULL AND p.scope_branch_id IS NOT NULL AND s.scope_branch_id<>p.scope_branch_id LIMIT 1`,
    )) as unknown[];
    if (conflicts.length)
      throw new Error(
        `Cross-branch legacy reference: ${r.source_table}.${r.source_column}; resolve ownership before migrating`,
      );
  }
  // Canonical authorization catalogs are globally readable, never globally editable.
  if (tables.includes('permission'))
    await q.query('UPDATE public.permission SET scope_branch_id=NULL');
  if (tables.includes('role'))
    await q.query(
      `UPDATE public.role SET scope_branch_id=NULL WHERE code IN ('super_admin','branch_admin','teacher','student')`,
    );
  if (tables.includes('role_permission'))
    await q.query(
      `UPDATE public.role_permission rp SET scope_branch_id=NULL FROM public.role r WHERE rp.role_id=r.id AND r.scope_branch_id IS NULL`,
    );
  if (['user', 'staff', 'role', 'user_role'].every((t) => tables.includes(t))) {
    for (const [code, name] of [
      ['branch_admin', 'Quản trị chi nhánh'],
      ['teacher', 'Giáo viên'],
      ['student', 'Học sinh'],
    ])
      await q.query(
        `INSERT INTO public.role(id,code,name) VALUES($1,$2,$3) ON CONFLICT(code) DO NOTHING`,
        [randomUUID(), code, name],
      );
    // ADMIN is branch-scoped even if a legacy account once held super_admin.
    await q.query(
      `DELETE FROM public.user_role ur USING public."user" u,public.staff s,public.role r WHERE ur.user_id=u.id AND u.staff_id=s.id AND ur.role_id=r.id AND upper(regexp_replace(trim(s.type),'[[:space:]-]+','_','g'))<>'SUPER_ADMIN' AND r.code='super_admin'`,
    );
    await q.query(
      `UPDATE public.staff SET scope_branch_id=NULL WHERE upper(regexp_replace(trim(type),'[[:space:]-]+','_','g'))='SUPER_ADMIN'`,
    );
    await q.query(
      `UPDATE public."user" u SET scope_branch_id=NULL FROM public.staff s WHERE u.staff_id=s.id AND upper(regexp_replace(trim(s.type),'[[:space:]-]+','_','g'))='SUPER_ADMIN'`,
    );
    for (const r of refs.filter(
      (r) => r.mode === 'enforce' && r.target_table === 'user',
    ))
      await q.query(
        `UPDATE public.${ident(r.source_table)} s SET scope_branch_id=NULL FROM public."user" u JOIN public.staff st ON st.id=u.staff_id WHERE s.${ident(r.source_column)}::text=u.id::text AND upper(regexp_replace(trim(st.type),'[[:space:]-]+','_','g'))='SUPER_ADMIN'`,
      );
    const admins = (await q.query(
      `SELECT u.id,u.scope_branch_id,r.id AS role_id FROM public."user" u JOIN public.staff s ON s.id=u.staff_id CROSS JOIN public.role r WHERE upper(trim(s.type))='ADMIN' AND r.code='branch_admin' AND NOT EXISTS(SELECT 1 FROM public.user_role ur WHERE ur.user_id=u.id AND ur.role_id=r.id)`,
    )) as { id: string; scope_branch_id: string; role_id: string }[];
    for (const admin of admins)
      await q.query(
        `INSERT INTO public.user_role(id,user_id,role_id,scope_branch_id) VALUES($1,$2,$3,$4)`,
        [randomUUID(), admin.id, admin.role_id, admin.scope_branch_id],
      );
  }
  await q.query(
    `CREATE OR REPLACE FUNCTION branch_security.current_branch() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULLIF(current_setting('crm.branch_id',true),'')::uuid $$`,
  );
  await q.query(`CREATE OR REPLACE FUNCTION branch_security.enforce_write() RETURNS trigger LANGUAGE plpgsql AS $$
    DECLARE tenant uuid:=branch_security.current_branch(); data jsonb:=to_jsonb(NEW); owner uuid; r record; value text; parent_owner uuid; n integer; candidate uuid;
    BEGIN
      owner:=NEW.scope_branch_id;
      IF tenant IS NOT NULL THEN
        IF TG_TABLE_NAME='permission' THEN RAISE EXCEPTION 'System permissions are read-only' USING ERRCODE='42501'; END IF;
        IF TG_TABLE_NAME='branch' AND (TG_OP='INSERT' OR NEW.id<>tenant) THEN RAISE EXCEPTION 'Cannot create or move branches' USING ERRCODE='42501'; END IF;
        IF TG_OP='UPDATE' AND owner IS DISTINCT FROM OLD.scope_branch_id THEN RAISE EXCEPTION 'Cannot change record ownership' USING ERRCODE='42501'; END IF;
        IF TG_OP='UPDATE' AND OLD.scope_branch_id IS DISTINCT FROM tenant THEN RAISE EXCEPTION 'Shared configuration is read-only' USING ERRCODE='42501'; END IF;
        IF owner IS NOT NULL AND owner<>tenant THEN RAISE EXCEPTION 'Wrong branch' USING ERRCODE='42501'; END IF;
        IF TG_TABLE_NAME='staff' AND upper(regexp_replace(trim(data->>'type'),'[[:space:]-]+','_','g'))='SUPER_ADMIN' THEN RAISE EXCEPTION 'Cannot grant system administrator access' USING ERRCODE='42501'; END IF;
        IF TG_TABLE_NAME='role' AND lower(trim(data->>'code')) IN ('super_admin','branch_admin') THEN RAISE EXCEPTION 'Protected administrator role' USING ERRCODE='42501'; END IF;
        owner:=tenant;
      ELSIF TG_TABLE_NAME='branch' THEN owner:=NEW.id;
      ELSIF TG_TABLE_NAME='staff' AND upper(regexp_replace(trim(data->>'type'),'[[:space:]-]+','_','g'))='SUPER_ADMIN' THEN owner:=NULL;
      END IF;
      FOR r IN SELECT * FROM branch_security.reference_rule WHERE source_table=TG_TABLE_NAME ORDER BY (mode='hint') LOOP
        value:=CASE WHEN r.json_key='' THEN data->>r.source_column ELSE data->r.source_column->>r.json_key END;
        IF value IS NULL OR value='' THEN CONTINUE; END IF;
        IF r.mode='hint' AND owner IS NOT NULL THEN CONTINUE; END IF;
        EXECUTE format('SELECT scope_branch_id FROM public.%I WHERE %I::text=$1',r.target_table,r.target_column) INTO parent_owner USING value;
        GET DIAGNOSTICS n=ROW_COUNT;
        IF tenant IS NOT NULL AND r.mode='enforce' AND n=0 THEN RAISE EXCEPTION 'Reference is outside branch or does not exist' USING ERRCODE='42501'; END IF;
        IF n>0 AND parent_owner IS NOT NULL THEN
          IF owner IS NULL THEN owner:=parent_owner;
          ELSIF r.mode='enforce' AND owner<>parent_owner THEN RAISE EXCEPTION 'Cross-branch reference' USING ERRCODE='42501'; END IF;
        END IF;
      END LOOP;
      IF TG_TABLE_NAME='staff' AND upper(regexp_replace(trim(data->>'type'),'[[:space:]-]+','_','g'))='SUPER_ADMIN' THEN owner:=NULL; END IF;
      IF tenant IS NOT NULL AND TG_TABLE_NAME='portal_record' THEN
        value:=data->>'owner_id';
        IF value IS NOT NULL THEN
          SELECT id INTO candidate FROM public.student WHERE id::text=value;
          IF candidate IS NULL THEN SELECT id INTO candidate FROM public.staff WHERE id::text=value; END IF;
          IF candidate IS NULL THEN SELECT id INTO candidate FROM public."user" WHERE id::text=value; END IF;
          IF candidate IS NULL THEN RAISE EXCEPTION 'Record owner is outside branch' USING ERRCODE='42501'; END IF;
        END IF;
        value:=data->>'parent_id';
        IF value IS NOT NULL THEN
          EXECUTE format('SELECT id FROM public.%I WHERE id::text=$1', CASE WHEN data->>'kind' IN ('attendance','report') THEN 'schedule' WHEN data->>'kind'='submission-files' THEN 'homework_submission' ELSE 'portal_record' END) INTO candidate USING value;
          IF candidate IS NULL THEN RAISE EXCEPTION 'Parent record is outside branch' USING ERRCODE='42501'; END IF;
        END IF;
      END IF;
      IF tenant IS NOT NULL AND TG_TABLE_NAME IN ('portal_record','crm_workspace_record') THEN
        FOR value IN SELECT jsonb_array_elements_text(COALESCE(data->'content'->'fileIds','[]'::jsonb)) LOOP
          SELECT id INTO candidate FROM public.file_object WHERE id::text=value;
          IF candidate IS NULL THEN RAISE EXCEPTION 'File is outside branch' USING ERRCODE='42501'; END IF;
        END LOOP;
      END IF;
      NEW.scope_branch_id:=owner; RETURN NEW;
    END $$`);
  const shared = new Set(['permission', 'role', 'role_permission']);
  await q.query(
    `CREATE OR REPLACE FUNCTION branch_security.enforce_delete() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF branch_security.current_branch() IS NOT NULL AND OLD.scope_branch_id IS DISTINCT FROM branch_security.current_branch() THEN RAISE EXCEPTION 'Shared configuration is read-only' USING ERRCODE='42501'; END IF; RETURN OLD; END $$`,
  );
  for (const t of tables) {
    const table = `public.${ident(t)}`;
    const own =
      t === 'branch'
        ? `id=branch_security.current_branch()`
        : `scope_branch_id=branch_security.current_branch()`;
    const globalRead = shared.has(t)
      ? ` OR (scope_branch_id IS NULL${t === 'role' ? " AND lower(trim(code)) IN ('teacher','student','branch_admin')" : t === 'role_permission' ? ` AND EXISTS(SELECT 1 FROM public.role r WHERE r.id=role_id)` : ''})`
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
    const writable =
      t === 'permission' ? 'false' : t === 'branch' ? 'false' : own;
    await q.query(
      `CREATE POLICY branch_insert ON ${table} FOR INSERT WITH CHECK (branch_security.current_branch() IS NULL OR (${writable}))`,
    );
    await q.query(
      `CREATE POLICY branch_update ON ${table} FOR UPDATE USING (branch_security.current_branch() IS NULL OR (${own})${globalRead}) WITH CHECK (branch_security.current_branch() IS NULL OR (${t === 'permission' ? 'false' : own}))`,
    );
    await q.query(
      `CREATE POLICY branch_delete ON ${table} FOR DELETE USING (branch_security.current_branch() IS NULL OR (${t === 'permission' ? 'false' : own})${globalRead})`,
    );
    await q.query(`DROP TRIGGER IF EXISTS branch_scope_write ON ${table}`);
    await q.query(
      `CREATE TRIGGER branch_scope_write BEFORE INSERT OR UPDATE ON ${table} FOR EACH ROW EXECUTE FUNCTION branch_security.enforce_write()`,
    );
    await q.query(`DROP TRIGGER IF EXISTS branch_scope_delete ON ${table}`);
    await q.query(
      `CREATE TRIGGER branch_scope_delete BEFORE DELETE ON ${table} FOR EACH ROW EXECUTE FUNCTION branch_security.enforce_delete()`,
    );
  }
  await q.query(`CREATE OR REPLACE FUNCTION branch_security.ready() RETURNS boolean LANGUAGE sql STABLE AS $$
    SELECT NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname=current_user AND (rolsuper OR rolbypassrls))
      AND EXISTS(SELECT 1 FROM branch_security.protected_table)
      AND NOT EXISTS(SELECT 1 FROM branch_security.protected_table t LEFT JOIN pg_class c ON c.oid=to_regclass('public.'||quote_ident(t.name)) WHERE c.oid IS NULL OR NOT c.relrowsecurity OR NOT c.relforcerowsecurity)
      AND NOT EXISTS(SELECT 1 FROM branch_security.protected_table t WHERE (SELECT count(*) FROM pg_policies p WHERE p.schemaname='public' AND p.tablename=t.name AND p.policyname IN ('branch_read','branch_insert','branch_update','branch_delete'))<>4)
      AND NOT EXISTS(SELECT 1 FROM branch_security.protected_table t WHERE (SELECT count(*) FROM pg_policies p WHERE p.schemaname='public' AND p.tablename=t.name)<>4)
      AND NOT EXISTS(SELECT 1 FROM branch_security.protected_table t WHERE (SELECT count(*) FROM pg_trigger g WHERE g.tgrelid=to_regclass('public.'||quote_ident(t.name)) AND g.tgname IN ('branch_scope_write','branch_scope_delete') AND g.tgenabled<>'D')<>2)
  $$`);
  await q.query(`GRANT USAGE ON SCHEMA branch_security TO PUBLIC`);
  await q.query(
    `GRANT SELECT ON branch_security.protected_table,branch_security.reference_rule TO PUBLIC`,
  );
}
