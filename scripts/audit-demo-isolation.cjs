require('dotenv/config');const {Client}=require('pg');
const c=new Client({host:process.env.DB_HOST,port:Number(process.env.DB_PORT||5432),database:process.env.DB_DATABASE,user:process.env.DB_USERNAME,password:process.env.DB_PASSWORD,connectionTimeoutMillis:10000,query_timeout:15000});
(async()=>{try{await c.connect();await c.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
 const out={};
 const queries={
  branches:'SELECT id,code,name,status FROM branch ORDER BY code',
  classes:`SELECT cl.id,cl.code,cl.name,cl.status,co.code AS course_code,(SELECT count(*)::int FROM enrollment e WHERE e.class_id=cl.id) AS enrollments,(SELECT count(*)::int FROM schedule sc WHERE sc.class_id=cl.id) AS schedules,(SELECT json_agg(json_build_object('staff_code',s.code,'staff_name',s.name,'branch_code',b.code)) FROM class_staff cs JOIN staff s ON s.id=cs.staff_id JOIN branch b ON b.id=s.branch_id WHERE cs.class_id=cl.id) AS staff_links FROM "class" cl JOIN course co ON co.id=cl.course_id ORDER BY cl.code`,
  courses:'SELECT id,code,name,status FROM course ORDER BY code',
  staff:`SELECT s.id,s.code,s.name,s.type,s.status,b.code AS branch_code,u.email,u.status AS account_status FROM staff s LEFT JOIN branch b ON b.id=s.branch_id LEFT JOIN "user" u ON u.staff_id=s.id ORDER BY s.code`,
  students:`SELECT s.id,s.code,s.name,s.status,b.code AS branch_code FROM student s JOIN branch b ON b.id=s.branch_id ORDER BY s.code`,
  catalog: `SELECT 'room' AS kind,code,name FROM room UNION ALL SELECT 'department',code,name FROM department UNION ALL SELECT 'position',code,name FROM position UNION ALL SELECT 'specialty',code,name FROM specialty`,
  restricted:`SELECT c.relname,has_table_privilege(current_user,c.oid,'SELECT') AS can_select,c.relkind,pg_relation_size(c.oid,'main')::text AS heap_bytes FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname IN ('portal_record','crm_workspace_record')`,
 };
 for(const [key,sql]of Object.entries(queries))out[key]=(await c.query(sql)).rows;
 await c.query('ROLLBACK');console.log(JSON.stringify({readOnly:true,...out},null,2));
}catch(e){await c.query('ROLLBACK').catch(()=>{});console.error(e.message);process.exitCode=1}finally{await c.end()}})();
