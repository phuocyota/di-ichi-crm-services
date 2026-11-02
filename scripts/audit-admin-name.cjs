require('dotenv/config');
const {Client}=require('pg');
const c=new Client({host:process.env.DB_HOST,port:Number(process.env.DB_PORT||5432),database:process.env.DB_DATABASE,user:process.env.DB_USERNAME,password:process.env.DB_PASSWORD,connectionTimeoutMillis:10000,query_timeout:15000});
(async()=>{try{await c.connect();await c.query('BEGIN READ ONLY');
const rows=(await c.query(`SELECT s.id,s.code,s.name,encode(convert_to(s.name,'UTF8'),'hex') AS name_utf8_hex,b.name AS branch_name,u.id AS account_id,u.email FROM staff s JOIN branch b ON b.id=s.branch_id LEFT JOIN "user" u ON u.staff_id=s.id WHERE s.code=$1`,['ADMIN-DALAT'])).rows;
const permissions=(await c.query(`SELECT current_user AS db_role,has_column_privilege(current_user,'public.staff','name','UPDATE') AS can_update_staff_name`)).rows;
await c.query('ROLLBACK');console.log(JSON.stringify({readOnly:true,rows,permissions},null,2));
}catch(e){await c.query('ROLLBACK').catch(()=>{});console.error(e.message);process.exitCode=1}finally{await c.end()}})();
