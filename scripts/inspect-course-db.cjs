require('dotenv/config');
const { Client } = require('pg');
const client = new Client({ host: process.env.DB_HOST, port: Number(process.env.DB_PORT || 5432), database: process.env.DB_DATABASE, user: process.env.DB_USERNAME, password: process.env.DB_PASSWORD, connectionTimeoutMillis: 20000, query_timeout: 20000 });
(async () => {
  try {
    await client.connect();
    for (const query of [
      "SELECT current_database() db, current_user db_user, has_table_privilege(current_user, 'public.course', 'INSERT') can_insert, has_table_privilege(current_user, 'public.course', 'UPDATE') can_update, pg_get_userbyid(relowner) owner FROM pg_class WHERE oid='public.course'::regclass",
      "SELECT column_name,data_type,is_nullable,column_default FROM information_schema.columns WHERE table_schema='public' AND table_name='course' ORDER BY ordinal_position",
      'SELECT id,code,name,level,default_tuition_fee,status FROM public.course ORDER BY code',
      "SELECT conname, pg_get_constraintdef(oid) definition FROM pg_constraint WHERE conrelid='public.course'::regclass OR confrelid='public.course'::regclass",
    ]) console.log(JSON.stringify((await client.query(query)).rows));
    if (process.argv.includes('--apply')) {
      try {
        await client.query('BEGIN');
        await client.query("SET LOCAL lock_timeout = '5s'");
        await client.query(require('fs').readFileSync(require('path').join(__dirname, 'seed-star-courses.sql'), 'utf8'));
        const codes = ['LITTLE-STARS', 'BRIGHT-STARS', 'FUTURE-STARS', 'DI-ICHI-LEADER'];
        const check = await client.query('SELECT * FROM public.course WHERE code = ANY($1::varchar[]) ORDER BY code', [codes]);
        if (check.rowCount !== 4) throw new Error('Expected exactly four courses; rolling back');
        await client.query('COMMIT');
        console.log('COMMITTED');
        console.log(JSON.stringify((await client.query('SELECT code,name,age_range,level,duration,output_certificate,orientation,default_tuition_fee,status FROM public.course WHERE code = ANY($1::varchar[]) ORDER BY code', [codes])).rows));
      } catch (error) { await client.query('ROLLBACK'); throw error; }
    }
  } catch (error) { console.error(error.message); process.exitCode = 1; }
  finally { await client.end(); }
})();
