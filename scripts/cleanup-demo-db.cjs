require('dotenv/config');
const { Client } = require('pg');
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('node:assert/strict');

const client = new Client({
  host: process.env.DB_HOST, port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_DATABASE, user: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD, connectionTimeoutMillis: 10000,
  query_timeout: 20000,
});
const quote = value => '"' + value.replaceAll('"', '""') + '"';
const tableName = value => 'public.' + quote(value);
const demo = row => typeof row.code === 'string' && row.code.startsWith('DEMO-');

(async () => {
  let committed = false;
  try {
    await client.connect();
    await client.query('BEGIN');
    await client.query("SET LOCAL lock_timeout = '5s'");
    const tables = (await client.query("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename")).rows.map(row => row.tablename);
    await client.query('LOCK TABLE ' + tables.map(tableName).join(', ') + ' IN SHARE ROW EXCLUSIVE MODE');
    const snapshot = async () => {
      const result = {};
      for (const table of tables) result[table] = (await client.query('SELECT * FROM ' + tableName(table) + ' ORDER BY id')).rows;
      return result;
    };
    const before = await snapshot();
    const foreignKeys = (await client.query(`
      SELECT src.relname source, dst.relname target, a.attname column_name, b.attname target_column
      FROM pg_constraint fk JOIN pg_class src ON src.oid=fk.conrelid
      JOIN pg_class dst ON dst.oid=fk.confrelid
      JOIN pg_attribute a ON a.attrelid=src.oid AND a.attnum=fk.conkey[1]
      JOIN pg_attribute b ON b.attrelid=dst.oid AND b.attnum=fk.confkey[1]
      WHERE fk.contype='f' AND fk.connamespace='public'::regnamespace
    `)).rows;
    const deleted = {};
    deleted.class = (await client.query("DELETE FROM public.class WHERE code LIKE 'DEMO-%' RETURNING id,code")).rows;
    // Do not remove staff used by a surviving class, schedule, or login account.
    deleted.staff = (await client.query(`DELETE FROM public.staff s WHERE s.code LIKE 'DEMO-%'
      AND NOT EXISTS (SELECT 1 FROM public."user" u WHERE u.staff_id=s.id)
      AND NOT EXISTS (SELECT 1 FROM public.schedule x WHERE x.teacher_id=s.id)
      AND NOT EXISTS (SELECT 1 FROM public.class_staff x WHERE x.staff_id=s.id)
      AND NOT EXISTS (SELECT 1 FROM public.class_teacher x WHERE x.teacher_id=s.id)
      AND NOT EXISTS (SELECT 1 FROM public.finance_transaction x WHERE x.collector_id=s.id)
      AND NOT EXISTS (SELECT 1 FROM public.payment x WHERE x.collector_id=s.id)
      AND NOT EXISTS (SELECT 1 FROM public.score x WHERE x.teacher_id=s.id)
      AND NOT EXISTS (SELECT 1 FROM public.candidate_appointment x WHERE x.assigned_staff_id=s.id)
      RETURNING s.id,s.code`)).rows;
    for (const table of ['room', 'course', 'department', 'position', 'specialty', 'branch']) {
      const refs = foreignKeys.filter(fk => fk.target === table);
      const guards = refs.map(fk => 'NOT EXISTS (SELECT 1 FROM ' + tableName(fk.source) + ' ref WHERE ref.' + quote(fk.column_name) + '=target.' + quote(fk.target_column) + ')');
      deleted[table] = (await client.query('DELETE FROM ' + tableName(table) + " target WHERE target.code LIKE 'DEMO-%'" + (guards.length ? ' AND ' + guards.join(' AND ') : '') + ' RETURNING target.id,target.code')).rows;
    }
    const after = await snapshot();
    for (const table of tables) {
      const protectedRows = before[table].filter(row => table === 'student' || table === 'user' || (Object.hasOwn(row, 'code') && !demo(row)));
      const remaining = new Map(after[table].map(row => [String(row.id), row]));
      for (const row of protectedRows) assert.deepEqual(remaining.get(String(row.id)), row, 'Protected record changed: ' + table + '/' + row.id);
    }
    const changes = {};
    for (const table of tables) {
      const remaining = new Map(after[table].map(row => [String(row.id), row]));
      const affected = before[table].filter(row => JSON.stringify(row) !== JSON.stringify(remaining.get(String(row.id))));
      if (affected.length) changes[table] = { before: affected, after: after[table].filter(row => affected.some(old => old.id === row.id)) };
    }
    const report = Object.fromEntries(tables.filter(t => before[t].length !== after[t].length).map(t => [t, { before: before[t].length, after: after[t].length, removed: before[t].length - after[t].length }]));
    const retainedDemo = Object.fromEntries(tables.map(t => [t, after[t].filter(demo).map(row => row.code)]).filter(([, codes]) => codes.length));
    console.log(JSON.stringify({ report, deletedCodes: Object.fromEntries(Object.entries(deleted).map(([t, rows]) => [t, rows.map(row => row.code)])), retainedDemo }));
    if (!process.argv.includes('--apply')) {
      await client.query('ROLLBACK');
      console.log('DRY RUN ROLLED BACK');
      return;
    }
    const backup = path.join(os.tmpdir(), 'di-ichi-demo-cleanup-' + Date.now() + '.json');
    fs.writeFileSync(backup, JSON.stringify({ database: process.env.DB_DATABASE, createdAt: new Date().toISOString(), changes }, null, 2), { flag: 'wx' });
    await client.query('COMMIT');
    committed = true;
    const verified = await snapshot();
    for (const table of tables) assert.deepEqual(verified[table], after[table], 'Post-commit verification mismatch: ' + table);
    console.log(JSON.stringify({ committed: true, postCommitVerified: true, backup, counts: Object.fromEntries(tables.filter(t => report[t] || ['student', 'user', 'staff', 'class'].includes(t)).map(t => [t, verified[t].length])) }));
  } catch (error) {
    if (!committed) await client.query('ROLLBACK').catch(() => {});
    console.error(JSON.stringify({ committed, error: error.message }));
    process.exitCode = 1;
  } finally { await client.end(); }
})();
