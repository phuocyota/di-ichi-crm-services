require('dotenv/config');
const {Client}=require('pg');
const assert=require('node:assert/strict');
const apply=process.argv.includes('--apply');
const code='DEMO-CLASS-DL-001';
const name='Lớp Demo Đà Lạt 01';
const teacherEmail='teacher.demo.dalat@di-ichi.edu.vn';
const c=new Client({host:process.env.DB_HOST,port:Number(process.env.DB_PORT||5432),database:process.env.DB_DATABASE,user:process.env.DB_USERNAME,password:process.env.DB_PASSWORD,connectionTimeoutMillis:10000,query_timeout:15000});
(async()=>{let committed=false;try{
 await c.connect();await c.query(apply?'BEGIN':'BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
 await c.query("SET LOCAL lock_timeout='5s'");
 if(apply)await c.query('LOCK TABLE public.branch,public.course,public.staff,public."user",public."class",public.class_staff IN SHARE ROW EXCLUSIVE MODE');
 const branches=(await c.query("SELECT id,code,name,status FROM branch WHERE code='BR-DL'")).rows;
 assert.equal(branches.length,1);const branch=branches[0];assert.equal(branch.name,'Cơ sở Đà Lạt');assert.equal(branch.status.toLowerCase(),'active');
 const teachers=(await c.query(`SELECT s.id,s.code,s.name,s.branch_id,s.type,s.status,u.status AS account_status,u.locked_at FROM staff s JOIN "user" u ON u.staff_id=s.id WHERE lower(u.email)=$1 AND s.deleted_at IS NULL`,[teacherEmail])).rows;
 assert.equal(teachers.length,1);const teacher=teachers[0];assert.equal(teacher.branch_id,branch.id);assert.equal(teacher.type,'TEACHER');assert.equal(teacher.status,'active');assert.equal(teacher.account_status,'ACTIVE');assert.equal(teacher.locked_at,null);
 const courses=(await c.query("SELECT id,code,name,status FROM course WHERE code='DEMO-COURSE-COMM' AND lower(status)='active'")).rows;
 assert.equal(courses.length,1,'Expected existing active demo course');const course=courses[0];
 assert.equal((await c.query('SELECT id FROM "class" WHERE code=$1',[code])).rowCount,0,'Demo class already exists; refusing to duplicate or overwrite');
 const tables=['class','class_staff','course','student','enrollment','schedule'];
 const snapshot=async()=>{const rows={};for(const t of tables)rows[t]=(await c.query('SELECT * FROM public."'+t+'" ORDER BY id')).rows;return rows};
 const before=await snapshot();
 const permission=(await c.query(`SELECT t,has_table_privilege(current_user,'public.'||quote_ident(t),'INSERT') AS can_insert FROM unnest(ARRAY['class','class_staff']) t`)).rows;
 const plan={code,name,course,branch,teacher:{id:teacher.id,name:teacher.name,email:teacherEmail},startDate:'2026-10-31',endDate:'2027-01-31',maxSize:20,status:'active'};
 console.log(JSON.stringify({apply,plan,permission},null,2));
 if(!apply){await c.query('ROLLBACK');return}
 assert.ok(permission.every(p=>p.can_insert),'Missing INSERT privilege');
 const created=(await c.query(`INSERT INTO "class"(code,course_id,name,max_size,start_date,end_date,status,note) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,[code,course.id,name,plan.maxSize,plan.startDate,plan.endDate,plan.status,'Lớp demo thuộc cơ sở Đà Lạt, dành cho thao tác thử nghiệm. Chưa xếp lịch hoặc ghi danh học viên.'])).rows[0];
 const link=(await c.query(`INSERT INTO class_staff(class_id,staff_id,role) VALUES($1,$2,'teacher') RETURNING id`,[created.id,teacher.id])).rows[0];
 const verify=async()=>{
  const after=await snapshot();
  for(const t of tables){
   const added=t==='class'?created.id:t==='class_staff'?link.id:null;
   assert.equal(after[t].length,before[t].length+(added?1:0),'Unexpected count: '+t);
   assert.deepEqual(after[t].filter(r=>r.id!==added),before[t],'Preexisting data changed: '+t);
  }
  const rows=(await c.query(`SELECT cl.id,cl.code,cl.name,cl.start_date,cl.end_date,cl.max_size,cl.status,co.name AS course_name,s.name AS teacher_name,b.code AS branch_code,b.name AS branch_name FROM "class" cl JOIN course co ON co.id=cl.course_id JOIN class_staff cs ON cs.class_id=cl.id JOIN staff s ON s.id=cs.staff_id JOIN branch b ON b.id=s.branch_id WHERE cl.id=$1 AND cs.role='teacher'`,[created.id])).rows;
  assert.equal(rows.length,1);assert.equal(rows[0].branch_code,'BR-DL');assert.equal(rows[0].name,name);return rows[0];
 };
 await verify();await c.query('COMMIT');committed=true;
 console.log(JSON.stringify({committed,postCommitVerified:true,class:await verify(),assignedTeacherEmail:teacherEmail,existingDataPreserved:true},null,2));
}catch(e){if(!committed)await c.query('ROLLBACK').catch(()=>{});console.error(JSON.stringify({committed,error:e.message}));process.exitCode=1}finally{await c.end()}})();
