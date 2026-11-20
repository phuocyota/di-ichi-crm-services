require('dotenv/config');
const { Client } = require('pg');
const { randomBytes } = require('node:crypto');
const { hash } = require('bcryptjs');
const assert = require('node:assert/strict');
const apply = process.argv.includes('--apply');
const api = 'https://be.di-ichi.edu.vn';
const email = 'teacher.demo@di-ichi.edu.vn';
const code = 'DEMO-GV-001';
const c = new Client({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_DATABASE,
  user: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  connectionTimeoutMillis: 10000,
  query_timeout: 15000,
});
(async () => {
  let connected = false,
    committed = false,
    created;
  try {
    const capabilityResponse = await fetch(
      api + '/auth/security-capabilities',
      { signal: AbortSignal.timeout(10000) },
    );
    const capabilityBody = await capabilityResponse.json();
    const capability = capabilityBody.data ?? capabilityBody;
    assert.ok(
      capabilityResponse.ok &&
        capability.adminBranchScope === 'postgres-rls-v1' &&
        capability.ready === true,
      'Backend branch isolation is not ready',
    );
    await c.connect();
    connected = true;
    await c.query(apply ? 'BEGIN' : 'BEGIN READ ONLY');
    if (apply)
      await c.query(
        "SELECT pg_advisory_xact_lock(hashtext('create-demo-teacher'))",
      );
    assert.equal(
      (await c.query('SELECT branch_security.ready() AS ready')).rows[0].ready,
      true,
    );
    const branches = (
      await c.query(
        "SELECT id,code,name,status FROM branch WHERE code='DEMO-BR-001'",
      )
    ).rows;
    assert.equal(branches.length, 1);
    const branch = branches[0];
    assert.equal(branch.status, 'active');
    const conflicts = (
      await c.query(
        `SELECT id FROM "user" WHERE lower(trim(email))=$1 UNION ALL SELECT id FROM staff WHERE code=$2 OR lower(trim(email))=$1`,
        [email, code],
      )
    ).rows;
    assert.equal(
      conflicts.length,
      0,
      'Account already exists; never overwrite its credentials',
    );
    const roles = (
      await c.query(
        "SELECT id,code FROM role WHERE lower(trim(code))='teacher'",
      )
    ).rows;
    assert.equal(roles.length, 1, 'Expected one existing teacher role');
    const privileges = (
      await c.query(
        `SELECT t,has_table_privilege(current_user,'public.'||quote_ident(t),'INSERT') ins,has_table_privilege(current_user,'public.'||quote_ident(t),'DELETE') del FROM unnest(ARRAY['staff','user','user_role'])t`,
      )
    ).rows;
    assert.ok(privileges.every((p) => p.ins && p.del));
    console.log(
      JSON.stringify({
        apply,
        email,
        code,
        type: 'TEACHER',
        branch,
        role: roles[0].code,
      }),
    );
    if (!apply) {
      await c.query('ROLLBACK');
      return;
    }
    await c.query("SELECT set_config('crm.branch_id',$1,true)", [branch.id]);
    const password = 'DemoTeacher!' + randomBytes(9).toString('base64url');
    const staff = (
      await c.query(
        `INSERT INTO staff(code,branch_id,name,type,email,status) VALUES($1,$2,$3,'TEACHER',$4,'active') RETURNING id,scope_branch_id`,
        [code, branch.id, 'Giáo viên Demo', email],
      )
    ).rows[0];
    const user = (
      await c.query(
        `INSERT INTO "user"(staff_id,email,password_hash,status) VALUES($1,$2,$3,'ACTIVE') RETURNING id,scope_branch_id`,
        [staff.id, email, await hash(password, 12)],
      )
    ).rows[0];
    const link = (
      await c.query(
        'INSERT INTO user_role(user_id,role_id) VALUES($1,$2) RETURNING scope_branch_id',
        [user.id, roles[0].id],
      )
    ).rows[0];
    for (const record of [staff, user, link])
      assert.equal(record.scope_branch_id, branch.id);
    created = { userId: user.id, staffId: staff.id, branchId: branch.id };
    await c.query('COMMIT');
    committed = true;
    const verify = (
      await c.query(
        `SELECT u.email,u.status,u.locked_at,u.scope_branch_id,s.name,s.type,s.status AS staff_status,s.branch_id,r.code AS role FROM "user" u JOIN staff s ON s.id=u.staff_id JOIN user_role ur ON ur.user_id=u.id JOIN role r ON r.id=ur.role_id WHERE u.id=$1`,
        [user.id],
      )
    ).rows;
    assert.equal(verify.length, 1);
    assert.equal(verify[0].scope_branch_id, branch.id);
    assert.equal(verify[0].branch_id, branch.id);
    assert.equal(verify[0].type, 'TEACHER');
    assert.equal(verify[0].role, 'teacher');
    assert.equal(verify[0].status, 'ACTIVE');
    assert.equal(verify[0].staff_status, 'active');
    assert.equal(verify[0].locked_at, null);
    const login = await fetch(api + '/auth/staff/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
      signal: AbortSignal.timeout(15000),
    });
    const loginBody = await login.json();
    const session = loginBody.data ?? loginBody;
    assert.ok(login.ok && session.accessToken, 'Teacher live login failed');
    assert.equal(session.userType, 'TEACHER');
    assert.equal(session.branchId, branch.id);
    // Cổng giáo viên: hồ sơ qua /portal/profile, lớp được phân công qua GET /class (đã lọc theo phạm vi).
    const snapshot = await fetch(api + '/class?size=100', {
      headers: { Authorization: 'Bearer ' + session.accessToken },
      signal: AbortSignal.timeout(15000),
    });
    const snapshotBody = await snapshot.json();
    const classes = (snapshotBody.data ?? snapshotBody).data;
    assert.ok(
      snapshot.ok && Array.isArray(classes),
      'Teacher portal classes failed',
    );
    console.log(
      JSON.stringify({
        committed,
        postCommitVerified: true,
        liveLoginVerified: true,
        portalSnapshotVerified: true,
        email,
        initialPassword: password,
        fullName: verify[0].name,
        branch: branch.name,
        assignedClasses: classes.length,
      }),
    );
  } catch (e) {
    if (connected && !committed) await c.query('ROLLBACK').catch(() => {});
    let revoked = false;
    if (committed && created) {
      try {
        await c.query('BEGIN');
        await c.query("SELECT set_config('crm.branch_id',$1,true)", [
          created.branchId,
        ]);
        await c.query('DELETE FROM user_role WHERE user_id=$1', [
          created.userId,
        ]);
        await c.query(
          'DELETE FROM "user" WHERE id=$1 AND staff_id=$2 AND email=$3',
          [created.userId, created.staffId, email],
        );
        await c.query(
          'DELETE FROM staff WHERE id=$1 AND branch_id=$2 AND code=$3',
          [created.staffId, created.branchId, code],
        );
        await c.query('COMMIT');
        revoked =
          (
            await c.query(
              'SELECT id FROM "user" WHERE id=$1 UNION ALL SELECT id FROM staff WHERE id=$2',
              [created.userId, created.staffId],
            )
          ).rowCount === 0;
      } catch {
        await c.query('ROLLBACK').catch(() => {});
      }
    }
    console.error(
      JSON.stringify({
        committed,
        createdAccountRevoked: revoked,
        error: e.message,
      }),
    );
    process.exitCode = 1;
  } finally {
    if (connected) await c.end();
  }
})();
