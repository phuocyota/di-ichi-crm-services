require('dotenv/config');
const {Client}=require('pg');
const bcrypt=require('bcryptjs');
const {randomBytes}=require('node:crypto');
const assert=require('node:assert/strict');
const apply=process.argv.includes('--apply');
const email='teacher.demo.dalat@di-ichi.edu.vn';
const code='DEMO-GV-DL-001';
const name='Giáo viên Demo Đà Lạt';
const c=new Client({host:process.env.DB_HOST,port:Number(process.env.DB_PORT||5432),database:process.env.DB_DATABASE,user:process.env.DB_USERNAME,password:process.env.DB_PASSWORD,connectionTimeoutMillis:10000,query_timeout:15000});
(async()=>{let committed=false;try{
 await c.connect();
 await c.query(apply?'BEGIN':'BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
 await c.query("SET LOCAL lock_timeout='5s'");
 if(apply)await c.query('LOCK TABLE public.branch,public.staff,public."user",public.user_role,public.role IN SHARE ROW EXCLUSIVE MODE');
 const branches=(await c.query("SELECT id,code,name,status FROM branch WHERE code='BR-DL'")).rows;
 assert.equal(branches.length,1,'Expected exactly one BR-DL branch');
 const branch=branches[0];
 assert.equal(branch.name,'Cơ sở Đà Lạt');
 assert.equal(branch.status.toLowerCase(),'active');
 const collisions=(await c.query(`SELECT 'user' AS source,id FROM "user" WHERE lower(trim(email))=$1 UNION ALL SELECT 'staff',id FROM staff WHERE lower(trim(email))=$1 OR code=$2`,[email,code])).rows;
 assert.equal(collisions.length,0,'Demo account/staff already exists; no existing record will be overwritten');
 const roles=(await c.query("SELECT id,code,name FROM role WHERE lower(code)='teacher'")).rows;
 assert.ok(roles.length<=1,'Ambiguous teacher role');
 const newRole=!roles.length;
 let role=roles[0]||{code:'teacher',name:'Giáo viên'};
 const permission=(await c.query(`SELECT t,has_table_privilege(current_user,'public.'||quote_ident(t),'INSERT') AS can_insert FROM unnest($1::text[]) t`,[['staff','user','user_role',...(newRole?['role']:[])]] )).rows;
 const counts=async()=>{const result={};for(const t of ['staff','user','user_role','role'])result[t]=Number((await c.query('SELECT count(*) FROM public."'+t+'"')).rows[0].count);return result};
 const before=await counts();
 console.log(JSON.stringify({apply,email,code,name,type:'TEACHER',branch,role,createTeacherRole:newRole,permission,before},null,2));
 if(!apply){await c.query('ROLLBACK');return}
 assert.ok(permission.every(p=>p.can_insert),'Missing INSERT privilege');
 const password='DemoDL!'+randomBytes(9).toString('base64url');
 const hash=await bcrypt.hash(password,12);
 if(newRole)role=(await c.query('INSERT INTO role(code,name) VALUES($1,$2) RETURNING id,code,name',[role.code,role.name])).rows[0];
 const staff=(await c.query(`INSERT INTO staff(code,branch_id,name,type,email,status) VALUES($1,$2,$3,'TEACHER',$4,'active') RETURNING id`,[code,branch.id,name,email])).rows[0];
 const account=(await c.query(`INSERT INTO "user"(staff_id,email,password_hash,status) VALUES($1,$2,$3,'ACTIVE') RETURNING id`,[staff.id,email,hash])).rows[0];
 await c.query('INSERT INTO user_role(user_id,role_id) VALUES($1,$2)',[account.id,role.id]);
 const after=await counts();
 for(const t of Object.keys(before))assert.equal(after[t],before[t]+(t==='role'&&!newRole?0:1),'Unexpected count: '+t);
 await c.query('COMMIT');committed=true;
 const verified=(await c.query(`SELECT u.email,u.status AS account_status,u.locked_at,s.id AS staff_id,s.code,s.name,s.type,s.status AS staff_status,b.id AS branch_id,b.code AS branch_code,r.code AS role_code FROM "user" u JOIN staff s ON s.id=u.staff_id JOIN branch b ON b.id=s.branch_id JOIN user_role ur ON ur.user_id=u.id JOIN role r ON r.id=ur.role_id WHERE u.id=$1`,[account.id])).rows;
 assert.equal(verified.length,1);assert.equal(verified[0].type,'TEACHER');assert.equal(verified[0].role_code.toLowerCase(),'teacher');assert.equal(verified[0].branch_id,branch.id);assert.equal(verified[0].account_status,'ACTIVE');assert.equal(verified[0].locked_at,null);
 // This initial credential is returned once; it is never written to a local file.
 console.log(JSON.stringify({committed,postCommitVerified:true,account:verified[0],initialPassword:password},null,2));
 const api='https://be.di-ichi.edu.vn';
 const login=await fetch(api+'/auth/staff/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password}),signal:AbortSignal.timeout(15000)});
 const payload=await login.json();const session=payload.data??payload;
 if(!login.ok||!session.accessToken){console.log(JSON.stringify({liveLoginVerified:false,status:login.status,message:payload.error?.message||payload.message}));return}
 assert.equal(session.userType,'TEACHER');assert.equal(session.branchId,branch.id);
 // Cổng giáo viên: hồ sơ qua /portal/profile, lớp được phân công qua GET /class (đã lọc theo phạm vi).
 const auth={headers:{Authorization:'Bearer '+session.accessToken},signal:AbortSignal.timeout(15000)};
 const profileRes=await fetch(api+'/portal/profile',auth);const profileBody=await profileRes.json();
 const snapshot=await fetch(api+'/class?size=100',auth);
 const data=await snapshot.json();const page=data.data??data;
 console.log(JSON.stringify({liveLoginVerified:true,userType:session.userType,branchId:session.branchId,portalProfileStatus:profileRes.status,portalProfile:profileRes.ok?(profileBody.data??profileBody):null,assignedClasses:snapshot.ok?page.total:null,message:snapshot.ok?undefined:data.error?.message||data.message},null,2));
}catch(e){if(!committed)await c.query('ROLLBACK').catch(()=>{});console.error(JSON.stringify({committed,error:e.message}));process.exitCode=1}finally{await c.end()}})();
