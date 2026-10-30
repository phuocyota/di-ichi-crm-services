require('dotenv/config');
const { Client } = require('pg');

// Read-only inventory. No DELETE/UPDATE, migrations or TypeORM synchronization.
const client = new Client({
  host: process.env.DB_HOST, port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_DATABASE, user: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD, connectionTimeoutMillis: 10000,
  query_timeout: 15000,
});
(async () => {
  try {
    await client.connect();
    await client.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const branches = (await client.query(`SELECT b.id,b.code,b.name,b.status,
      (SELECT count(*)::int FROM student s WHERE s.branch_id=b.id AND s.deleted_at IS NULL) AS students,
      (SELECT count(*)::int FROM student_guardian g JOIN student s ON s.id=g.student_id WHERE s.branch_id=b.id AND s.deleted_at IS NULL) AS guardians,
      (SELECT count(*)::int FROM staff s WHERE s.branch_id=b.id AND s.deleted_at IS NULL) AS staff,
      (SELECT count(*)::int FROM "user" u LEFT JOIN student s ON s.id=u.student_id LEFT JOIN staff t ON t.id=u.staff_id WHERE s.branch_id=b.id OR t.branch_id=b.id) AS accounts,
      (SELECT count(*)::int FROM schedule s WHERE s.branch_id=b.id) AS schedules,
      (SELECT count(*)::int FROM finance_transaction t WHERE t.branch_id=b.id) AS transactions
      FROM branch b ORDER BY b.name`)).rows;
    const demo = branches.filter(b => /quận\s*(1|7)\b/i.test(b.name));
    const ids = demo.map(b => b.id);
    const students = ids.length ? (await client.query(`SELECT s.id,s.code,s.name,s.status,s.branch_id,
      (SELECT count(*)::int FROM student_guardian g WHERE g.student_id=s.id) AS guardians,
      (SELECT count(*)::int FROM "user" u WHERE u.student_id=s.id) AS accounts,
      (SELECT count(*)::int FROM enrollment e WHERE e.student_id=s.id) AS enrollments
      FROM student s WHERE s.branch_id=ANY($1::uuid[]) AND s.deleted_at IS NULL ORDER BY s.branch_id,s.code`,[ids])).rows : [];
    const foreignKeys = (await client.query(`SELECT src.relname AS source,a.attname AS column_name,
      dst.relname AS target,fk.confdeltype AS delete_action
      FROM pg_constraint fk JOIN pg_class src ON src.oid=fk.conrelid
      JOIN pg_class dst ON dst.oid=fk.confrelid
      JOIN pg_attribute a ON a.attrelid=src.oid AND a.attnum=fk.conkey[1]
      WHERE fk.contype='f' AND fk.connamespace='public'::regnamespace
      AND dst.relname IN ('branch','student','student_guardian')
      ORDER BY dst.relname,src.relname`)).rows;
    await client.query('ROLLBACK');
    console.log(JSON.stringify({readOnly:true,database:process.env.DB_DATABASE,branches,demoBranches:demo,linkedStudents:students,foreignKeys},null,2));
  } catch (error) {
    await client.query('ROLLBACK').catch(()=>{});
    console.error(JSON.stringify({readOnly:true,error:error.message}));process.exitCode=1;
  } finally { await client.end(); }
})();
