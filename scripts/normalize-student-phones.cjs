require('dotenv/config');
const { Client } = require('pg');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const apply = process.argv.includes('--apply');
const client = new Client({host:process.env.DB_HOST,port:Number(process.env.DB_PORT||5432),database:process.env.DB_DATABASE,user:process.env.DB_USERNAME,password:process.env.DB_PASSWORD,connectionTimeoutMillis:10000,query_timeout:15000});
const tables=['student','student_guardian'];
// Add only the missing leading zero. Never invent additional missing digits.
const normalize=value=>typeof value==='string'&&/^[35789][0-9]{8}$/.test(value)?'0'+value:value;
(async()=>{let committed=false;try{
 await client.connect();
 await client.query(apply?'BEGIN':'BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
 await client.query("SET LOCAL lock_timeout='5s'");
 if(apply)await client.query('LOCK TABLE public.student,public.student_guardian IN SHARE ROW EXCLUSIVE MODE');
 const snapshot=async()=>{const rows={};for(const t of tables)rows[t]=(await client.query('SELECT * FROM public.'+t+' ORDER BY id')).rows;return rows};
 const before=await snapshot();
 const changes=tables.flatMap(t=>before[t].filter(r=>normalize(r.phone)!==r.phone).map(r=>({table:t,id:r.id,before:r.phone,after:normalize(r.phone)})));
 const unresolved=tables.flatMap(t=>before[t].filter(r=>r.phone&&!/^(0[35789][0-9]{8}|\+?84[35789][0-9]{8})$/.test(normalize(r.phone))).map(r=>({table:t,id:r.id,phone:r.phone})));
 const permission=(await client.query(`SELECT t,has_column_privilege(current_user,'public.'||t,'phone','UPDATE') AS can_update FROM unnest($1::text[]) t`,[tables])).rows;
 console.log(JSON.stringify({apply,changes,unresolved,permission},null,2));
 if(!apply){await client.query('ROLLBACK');return}
 assert.ok(permission.every(p=>p.can_update),'Missing phone UPDATE permission');
 const backup=path.join(os.tmpdir(),'di-ichi-phone-normalization-'+Date.now()+'.json');
 fs.writeFileSync(backup,JSON.stringify({createdAt:new Date().toISOString(),database:process.env.DB_DATABASE,changes},null,2),{flag:'wx',mode:0o600});
 for(const change of changes){const r=await client.query('UPDATE public.'+change.table+' SET phone=$1 WHERE id=$2 AND phone=$3',[change.after,change.id,change.before]);assert.equal(r.rowCount,1)}
 const verify=async()=>{const after=await snapshot();for(const t of tables){assert.equal(after[t].length,before[t].length);const byId=new Map(after[t].map(r=>[r.id,r]));for(const row of before[t])assert.deepEqual(byId.get(row.id),{...row,phone:normalize(row.phone)},'Unexpected data change '+t+'/'+row.id)}return after};
 await verify();
 await client.query('COMMIT');committed=true;
 await verify();
 console.log(JSON.stringify({committed,postCommitVerified:true,updated:Object.fromEntries(tables.map(t=>[t,changes.filter(c=>c.table===t).length])),unresolvedCount:unresolved.length,backup,otherDataPreserved:true},null,2));
}catch(e){if(!committed)await client.query('ROLLBACK').catch(()=>{});console.error(JSON.stringify({committed,error:e.message}));process.exitCode=1}finally{await client.end()}})();
