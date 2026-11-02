require('dotenv/config');
const {Client}=require('pg');const assert=require('node:assert/strict');
const apply=process.argv.includes('--apply');
const c=new Client({host:process.env.DB_HOST,port:Number(process.env.DB_PORT||5432),database:process.env.DB_DATABASE,user:process.env.DB_USERNAME,password:process.env.DB_PASSWORD,connectionTimeoutMillis:10000,query_timeout:20000});
const codes={branch:'DEMO-BR-001',course:'DEMO-COURSE-001',class:'DEMO-CLASS-001',room:'DEMO-ROOM-001'};
(async()=>{let committed=false;try{
 await c.connect();await c.query(apply?'BEGIN':'BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');await c.query("SET LOCAL lock_timeout='5s'");
 const tables=['branch','staff','user','role','user_role','course','class','room','class_room'];
 if(apply)await c.query('LOCK TABLE '+tables.map(t=>'public."'+t+'"').join(',')+' IN SHARE ROW EXCLUSIVE MODE');
 const snapshot=async()=>{const data={};for(const t of tables)data[t]=(await c.query('SELECT * FROM public."'+t+'" ORDER BY id')).rows;return data};
 const before=await snapshot();
 for(const [t,code]of Object.entries(codes))assert.ok(!before[t].some(r=>r.code===code),'Demo code already exists: '+t);
 const targets=['branch','course','class','room','class_room'];
 const permissions=(await c.query(`SELECT t,has_table_privilege(current_user,'public.'||quote_ident(t),'INSERT') AS can_insert FROM unnest($1::text[]) t`,[targets])).rows;
 console.log(JSON.stringify({apply,codes,permissionScope:'No account or permission changes',createsDemoRoomForClassBranchLink:true,permissions},null,2));
 if(!apply){await c.query('ROLLBACK');return}
 assert.ok(permissions.every(p=>p.can_insert),'Missing INSERT permission');
 const created=Object.fromEntries(tables.map(t=>[t,new Set()]));
 const insert=async(t,columns,values)=>{const row=(await c.query('INSERT INTO public."'+t+'" ('+columns.map(k=>'"'+k+'"').join(',')+') VALUES ('+values.map((_,i)=>'$'+(i+1)).join(',')+') RETURNING *',values)).rows[0];created[t].add(row.id);return row};
 const branch=await insert('branch',['code','name','status'],[codes.branch,'Cơ sở Demo','active']);
 const course=await insert('course',['code','name','status','orientation'],[codes.course,'Khóa học Demo','active','Khóa học dùng để thử nghiệm thao tác tại Cơ sở Demo.']);
 const cls=await insert('class',['code','course_id','name','max_size','start_date','end_date','status','note'],[codes.class,course.id,'Lớp học Demo 01',20,'2026-10-31','2027-01-31','active','Lớp thao tác demo tại Cơ sở Demo.']);
 const room=await insert('room',['branch_id','code','name','capacity','status'],[branch.id,codes.room,'Phòng học Demo',20,'active']);
 await insert('class_room',['class_id','room_id'],[cls.id,room.id]);
 const verify=async()=>{const after=await snapshot();for(const t of tables){assert.equal(after[t].length,before[t].length+created[t].size,'Unexpected count '+t);assert.deepEqual(after[t].filter(r=>!created[t].has(r.id)),before[t],'Existing data changed '+t)}
  const linked=(await c.query('SELECT b.code AS branch_code,cl.code AS class_code FROM class_room cr JOIN room r ON r.id=cr.room_id JOIN branch b ON b.id=r.branch_id JOIN "class" cl ON cl.id=cr.class_id WHERE cr.class_id=$1',[cls.id])).rows;assert.equal(linked.length,1);assert.equal(linked[0].branch_code,codes.branch);
 };
 await verify();await c.query('COMMIT');committed=true;await verify();
 console.log(JSON.stringify({committed,postCommitVerified:true,branch:{id:branch.id,code:branch.code,name:branch.name},course:{id:course.id,code:course.code,name:course.name},class:{id:cls.id,code:cls.code,name:cls.name},room:{code:room.code,name:room.name},existingDataPreserved:true},null,2));
}catch(e){if(!committed)await c.query('ROLLBACK').catch(()=>{});console.error(JSON.stringify({committed,error:e.message}));process.exitCode=1}finally{await c.end()}})();
