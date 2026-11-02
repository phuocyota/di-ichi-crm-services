require('dotenv/config');
const { Client } = require('pg');
const client = new Client({host:process.env.DB_HOST,port:Number(process.env.DB_PORT||5432),database:process.env.DB_DATABASE,user:process.env.DB_USERNAME,password:process.env.DB_PASSWORD,connectionTimeoutMillis:10000,query_timeout:15000});
(async()=>{try{
 await client.connect();
 await client.query('BEGIN READ ONLY');
 const students=(await client.query(`SELECT s.id,s.code,s.name,s.status,s.branch_id,s.created_at,s.updated_at,s.deleted_at,b.code AS branch_code,b.name AS branch_name FROM student s LEFT JOIN branch b ON b.id=s.branch_id WHERE s.name=ANY($1::text[]) OR s.code LIKE 'HV0%'`,[['Nguyễn Anh Hào','Nguyễn Minh Anh']])).rows;
 const branches=(await client.query('SELECT code,name FROM branch ORDER BY code')).rows;
 await client.query('ROLLBACK');
 console.log(JSON.stringify({readOnly:true,database:process.env.DB_DATABASE,students,branches},null,2));
}catch(e){await client.query('ROLLBACK').catch(()=>{});console.error(e.message);process.exitCode=1}finally{await client.end()}})();
