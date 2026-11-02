require('dotenv/config');
const { Client } = require('pg');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

const apply = process.argv.includes('--apply');
const targetCodes = ['DEMO-CLASS-DL-001','CLS-1786071905601','DEMO-GV-DL-001','DL-STF-001','DEMO-COURSE-COMM'];
const client = new Client({ host:process.env.DB_HOST,port:Number(process.env.DB_PORT||5432),database:process.env.DB_DATABASE,user:process.env.DB_USERNAME,password:process.env.DB_PASSWORD,connectionTimeoutMillis:10000,query_timeout:20000 });
const q = value => '"'+value.replaceAll('"','""')+'"';
const table = name => 'public.'+q(name);

(async()=>{
 let committed=false;
 try {
  await client.connect();
  await client.query(apply?'BEGIN':'BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
  await client.query("SET LOCAL lock_timeout='5s'");
  const tables=(await client.query("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename")).rows.map(r=>r.tablename);
  if(process.argv.includes('--access')){
   const permissions=(await client.query(`SELECT t.tablename,t.tableowner,has_table_privilege(current_user,format('public.%I',t.tablename),'SELECT') AS can_select,has_table_privilege(current_user,format('public.%I',t.tablename),'DELETE') AS can_delete,pg_has_role(current_user,t.tableowner,'MEMBER') AS owner_member,c.relkind,pg_relation_size(c.oid,'main')::text AS heap_bytes FROM pg_tables t JOIN pg_namespace n ON n.nspname=t.schemaname JOIN pg_class c ON c.relnamespace=n.oid AND c.relname=t.tablename WHERE schemaname='public' ORDER BY tablename`)).rows;
   if(process.argv.includes('--restricted-only'))console.log(JSON.stringify(permissions.filter(p=>!p.can_select),null,2));else
   console.log(JSON.stringify({identity:(await client.query('SELECT current_database() AS database,current_user AS db_role')).rows[0],permissions},null,2));await client.query('ROLLBACK');return;
  }
  const restricted=(await client.query(`SELECT c.relname AS name,c.relkind,pg_relation_size(c.oid,'main')::text AS heap_bytes FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname=ANY($1::text[]) AND NOT has_table_privilege(current_user,c.oid,'SELECT')`,[tables])).rows;
  const emptyRestricted=new Set(restricted.map(r=>r.name));
  const verifyRestrictedEmpty=async()=>{
   for(const name of emptyRestricted){
    const {rows:[r]}=await client.query(`SELECT c.relkind,pg_relation_size(c.oid,'main')::text AS heap_bytes FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname=$1`,[name]);
    assert.ok(r&&r.relkind==='r'&&r.heap_bytes==='0','Cannot prove restricted table is empty: '+name);
   }
  };
  await verifyRestrictedEmpty();
  if(apply) await client.query('LOCK TABLE '+tables.filter(t=>!emptyRestricted.has(t)).map(table).join(', ')+' IN SHARE ROW EXCLUSIVE MODE');
  const snapshot=async()=>{await verifyRestrictedEmpty();const result={};for(const t of tables)result[t]=emptyRestricted.has(t)?[]:(await client.query('SELECT * FROM '+table(t)+' ORDER BY id')).rows;return result};
  const before=await snapshot();
  const branch=before.branch.find(r=>r.code==='BR-DL');assert.ok(branch);
  const roots={class:before.class.filter(r=>['DEMO-CLASS-DL-001','CLS-1786071905601'].includes(r.code)),staff:before.staff.filter(r=>['DEMO-GV-DL-001','DL-STF-001'].includes(r.code)),course:before.course.filter(r=>r.code==='DEMO-COURSE-COMM')};
  assert.ok(roots.class.length<=2,'Unexpected approved class count');assert.equal(roots.staff.length,2,'Expected two approved demo staff');assert.equal(roots.course.length,1);
  for(const row of roots.staff)assert.equal(row.branch_id,branch.id,'Wrong staff branch');
  const approved=Object.fromEntries(Object.entries(roots).map(([t,rows])=>[t,new Set(rows.map(r=>r.id))]));
  console.log(JSON.stringify({approvedRoots:Object.fromEntries(Object.entries(roots).map(([t,rows])=>[t,rows.map(r=>({id:r.id,code:r.code,name:r.name}))]))}));
  const keys=(await client.query(`SELECT src.relname AS source,dst.relname AS target,fk.confdeltype AS action,
    ARRAY(SELECT a.attname::text FROM unnest(fk.conkey) WITH ORDINALITY x(attnum,n) JOIN pg_attribute a ON a.attrelid=src.oid AND a.attnum=x.attnum ORDER BY x.n) AS source_columns,
    ARRAY(SELECT a.attname::text FROM unnest(fk.confkey) WITH ORDINALITY x(attnum,n) JOIN pg_attribute a ON a.attrelid=dst.oid AND a.attnum=x.attnum ORDER BY x.n) AS target_columns
    FROM pg_constraint fk JOIN pg_class src ON src.oid=fk.conrelid JOIN pg_class dst ON dst.oid=fk.confrelid
    WHERE fk.contype='f' AND fk.connamespace='public'::regnamespace`)).rows;
  const remove=Object.fromEntries(tables.map(t=>[t,new Set()]));
  for(const [t,rows]of Object.entries(roots))for(const row of rows)remove[t].add(row.id);
  const refs={branchId:'branch',studentId:'student',guardianId:'student_guardian',staffId:'staff',classId:'class',userId:'user',accountId:'user'};
  const matchesJson=value=>value&&typeof value==='object'&&Object.entries(value).some(([key,value])=>refs[key]&&remove[refs[key]]?.has(value));
  let changed=true;
  while(changed){
   changed=false;
   const mark=(name,id)=>{if(!remove[name].has(id)){remove[name].add(id);changed=true}};
   for(const fk of keys.filter(f=>f.action==='c'))for(const row of before[fk.source]||[]){
    if(remove[fk.source].has(row.id)||fk.source_columns.some(c=>row[c]==null))continue;
    if((before[fk.target]||[]).some(parent=>remove[fk.target].has(parent.id)&&fk.source_columns.every((c,i)=>row[c]===parent[fk.target_columns[i]])))mark(fk.source,row.id);
   }
   // Shared catalogs used by surviving real records must remain intact.
   for(const catalog of ['department','position','specialty'])for(const row of before[catalog]){
    if(!row.code?.startsWith('DEMO-')||remove[catalog].has(row.id))continue;
    const used=keys.filter(f=>f.target===catalog).some(f=>(before[f.source]||[]).some(child=>!remove[f.source].has(child.id)&&f.source_columns.every((column,i)=>child[column]!=null&&child[column]===row[f.target_columns[i]])));
    if(!used)mark(catalog,row.id);
   }
   const allIds=new Set(Object.values(remove).flatMap(ids=>[...ids]));
   for(const row of before.candidate_appointment||[])if(remove.student.has(row.candidate_id))mark('candidate_appointment',row.id);
   for(const row of before.crm_workspace_record||[])if(matchesJson(row.content))mark('crm_workspace_record',row.id);
   for(const row of before.portal_record||[])if(allIds.has(row.owner_id)||allIds.has(row.parent_id))mark('portal_record',row.id);
   for(const row of before.audit_log||[])if(allIds.has(row.entity_id))mark('audit_log',row.id);
  }
  // Reject collateral deletion of branch-owned records outside the approved branches.
  for(const t of ['branch','student','room','finance_transaction'])assert.equal(remove[t]?.size||0,0,'Protected real data would be deleted: '+t);
  for(const [t,ids]of Object.entries(approved))assert.deepEqual(remove[t],ids,'Unapproved root deletion '+t);
  for(const row of before.staff)if(remove.staff.has(row.id))assert.equal(row.branch_id,branch.id);
  const keptCatalogs=Object.fromEntries(['department','position','specialty'].map(t=>[t,before[t].filter(r=>r.code?.startsWith('DEMO-')&&!remove[t].has(r.id)).map(r=>({code:r.code,name:r.name}))]));
  const setNull=[];
  for(const fk of keys.filter(f=>f.action==='n'))for(const row of before[fk.source]||[]){
   if(remove[fk.source].has(row.id)||fk.source_columns.some(c=>row[c]==null))continue;
   if((before[fk.target]||[]).some(parent=>remove[fk.target].has(parent.id)&&fk.source_columns.every((c,i)=>row[c]===parent[fk.target_columns[i]])))setNull.push({table:fk.source,id:row.id,columns:fk.source_columns});
  }
  for(const change of setNull)if(['branch','student','staff','schedule','finance_transaction'].includes(change.table))throw new Error('Surviving business record would change: '+change.table+'/'+change.id);
  const impact=Object.fromEntries(tables.filter(t=>remove[t].size).map(t=>[t,remove[t].size]));
  const manual=['crm_workspace_record','portal_record','audit_log','candidate_appointment'].filter(t=>remove[t]?.size);
  const rootTables=['class','staff','course','department','position','specialty'].filter(t=>remove[t].size);
  const privileged=[...rootTables,...manual];
  const permissions=(await client.query(`SELECT t AS table_name,has_table_privilege(current_user,format('public.%I',t),'DELETE') AS can_delete FROM unnest($1::text[]) t`,[privileged])).rows;
  const identity=(await client.query('SELECT current_database() AS database,current_user AS db_role')).rows[0];
  const preserved=Object.fromEntries(tables.map(t=>[t,before[t].length-remove[t].size]));
  console.log(JSON.stringify({apply,...identity,targetCodes,keptCatalogs,verifiedEmptyRestrictedTables:[...emptyRestricted],impact,setNull: setNull.map(x=>({table:x.table,columns:x.columns})),permissions,preservedCore:{student:preserved.student,staff:preserved.staff,user:preserved.user,branch:preserved.branch},fileObjectsRemoved:remove.file_object?.size||0}));
  if(!apply){await client.query('ROLLBACK');console.log('READ-ONLY PLAN: no mutations');return}
  if(permissions.some(p=>!p.can_delete))throw new Error('Missing DELETE privilege on '+permissions.filter(p=>!p.can_delete).map(p=>p.table_name).join(', '));
  const backupData=Object.fromEntries(tables.filter(t=>remove[t].size||setNull.some(x=>x.table===t)).map(t=>[t,before[t].filter(r=>remove[t].has(r.id)||setNull.some(x=>x.table===t&&x.id===r.id))]));
  const backup=path.join(os.tmpdir(),'di-ichi-dalat-demo-cleanup-'+Date.now()+'.json');
  fs.writeFileSync(backup,JSON.stringify({database:identity.database,createdAt:new Date().toISOString(),targetCodes,rows:backupData,deleteIds:Object.fromEntries(Object.entries(remove).filter(([,ids])=>ids.size).map(([t,ids])=>[t,[...ids]])),setNull},null,2),{flag:'wx',mode:0o600});
  for(const t of manual)await client.query('DELETE FROM '+table(t)+' WHERE id=ANY($1::uuid[])',[[...remove[t]]]);
  for(const t of rootTables)await client.query('DELETE FROM '+table(t)+' WHERE id=ANY($1::uuid[])',[[...remove[t]]]);
  const after=await snapshot();
  for(const t of tables){
   assert.equal(after[t].length,preserved[t],'Unexpected remaining count: '+t);
   const byId=new Map(after[t].map(r=>[r.id,r]));
   for(const row of before[t]){
    if(remove[t].has(row.id)){assert.ok(!byId.has(row.id),'Demo row survived: '+t);continue}
    const expected={...row};for(const change of setNull.filter(x=>x.table===t&&x.id===row.id))for(const c of change.columns)expected[c]=null;
    assert.deepEqual(byId.get(row.id),expected,'Non-demo data changed: '+t+'/'+row.id);
   }
  }
  await verifyRestrictedEmpty();
  await client.query('COMMIT');committed=true;
  const verified=await snapshot();
  for(const t of tables){const ids=new Set(verified[t].map(r=>r.id));for(const id of remove[t])assert.ok(!ids.has(id),'Demo data reappeared after commit: '+t);assert.equal(verified[t].length,after[t].length,'Post-commit count changed: '+t)}
  console.log(JSON.stringify({committed:true,postCommitVerified:true,backup,deleted:impact,remainingCore:{branch:verified.branch.length,student:verified.student.length,staff:verified.staff.length,user:verified.user.length},remainingBranches:verified.branch.map(r=>({code:r.code,name:r.name})),preservedOtherRows:true}));
 }catch(error){if(!committed)await client.query('ROLLBACK').catch(()=>{});console.error(JSON.stringify({committed,error:error.message}));process.exitCode=1}finally{await client.end()}
})();
