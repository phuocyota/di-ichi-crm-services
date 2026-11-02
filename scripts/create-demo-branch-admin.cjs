require('dotenv/config');
const { Client } = require('pg');
const { randomBytes } = require('node:crypto');
const { hash } = require('bcryptjs');
const assert = require('node:assert/strict');
const apply = process.argv.includes('--apply');
const api = 'https://be.di-ichi.edu.vn';
const email = 'admin.demo@di-ichi.edu.vn';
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
  let committed = false;
  let connected = false,
    created = null;
  try {
    // Old backend returns 404 here. Never create an unrestricted ADMIN as fallback.
    const response = await fetch(api + '/auth/security-capabilities', {
      signal: AbortSignal.timeout(10000),
    });
    const body = await response.json().catch(() => null);
    const capability = body?.data ?? body;
    assert.ok(
      response.ok &&
        capability?.adminBranchScope === 'postgres-rls-v1' &&
        capability.ready === true,
      'Backend/migration branch isolation is not deployed and ready; no account was created',
    );
    await c.connect();
    connected = true;
    await c.query(apply ? 'BEGIN' : 'BEGIN READ ONLY');
    if (apply)
      await c.query("SELECT pg_advisory_xact_lock(hashtext('create-demo-branch-admin'))");
    const ready = (await c.query('SELECT branch_security.ready() AS ready'))
      .rows[0];
    assert.equal(ready.ready, true, 'DB role/policies are not safe');
    const branch = (
      await c.query(
        "SELECT id,code,name,status FROM branch WHERE code='DEMO-BR-001'",
      )
    ).rows;
    assert.equal(branch.length, 1);
    assert.equal(branch[0].status, 'active');
    const role = (
      await c.query("SELECT id FROM role WHERE code='branch_admin'")
    ).rows;
    assert.equal(role.length, 1);
    const conflicts = (
      await c.query(
        `SELECT id FROM "user" WHERE lower(trim(email))=$1 UNION ALL SELECT id FROM staff WHERE code='DEMO-ADMIN-001' OR lower(trim(email))=$1`,
        [email],
      )
    ).rows;
    assert.equal(
      conflicts.length,
      0,
      'Demo account already exists; never overwrite credentials',
    );
    const permissions = (
      await c.query(
        `SELECT t,has_table_privilege(current_user,'public.'||quote_ident(t),'INSERT') can_insert,has_table_privilege(current_user,'public.'||quote_ident(t),'DELETE') can_delete FROM unnest(ARRAY['staff','user','user_role']) t`,
      )
    ).rows;
    assert.ok(permissions.every((r) => r.can_insert && r.can_delete));
    console.log(
      JSON.stringify({
        apply,
        email,
        branch: branch[0],
        role: 'branch_admin',
        userType: 'ADMIN',
        scope: 'branch',
        backendIsolationVerified: true,
      }),
    );
    if (!apply) {
      await c.query('ROLLBACK');
      return;
    }
    await c.query("SELECT set_config('crm.branch_id',$1,true)", [branch[0].id]);
    const password = 'DemoBranch!' + randomBytes(9).toString('base64url');
    const staff = (
      await c.query(
        `INSERT INTO staff(code,branch_id,name,type,email,status) VALUES('DEMO-ADMIN-001',$1,$2,'ADMIN',$3,'active') RETURNING id,scope_branch_id`,
        [branch[0].id, 'Qu\u1ea3n tr\u1ecb Demo', email],
      )
    ).rows[0];
    assert.equal(staff.scope_branch_id, branch[0].id);
    const user = (
      await c.query(
        `INSERT INTO "user"(staff_id,email,password_hash,status) VALUES($1,$2,$3,'ACTIVE') RETURNING id,scope_branch_id`,
        [staff.id, email, await hash(password, 12)],
      )
    ).rows[0];
    assert.equal(user.scope_branch_id, branch[0].id);
    const link = (
      await c.query(
        'INSERT INTO user_role(user_id,role_id) VALUES($1,$2) RETURNING scope_branch_id',
        [user.id, role[0].id],
      )
    ).rows[0];
    assert.equal(link.scope_branch_id, branch[0].id);
    created = { userId: user.id, staffId: staff.id, branchId: branch[0].id };
    await c.query('COMMIT');
    committed = true;
    const verified = (
      await c.query(
        'SELECT u.email,u.status,u.scope_branch_id,s.type FROM "user" u JOIN staff s ON s.id=u.staff_id WHERE u.id=$1',
        [user.id],
      )
    ).rows[0];
    assert.equal(verified.scope_branch_id, branch[0].id);
    assert.equal(verified.type, 'ADMIN');
    console.log(
      JSON.stringify({
        committed,
        postCommitVerified: true,
        email,
        scope: 'branch',
        branchCode: branch[0].code,
      }),
    );
    const login = await fetch(api + '/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
      signal: AbortSignal.timeout(15000),
    });
    const loginBody = await login.json();
    const session = loginBody.data ?? loginBody;
    assert.ok(login.ok && session.accessToken);
    assert.equal(session.adminScope, 'branch');
    assert.equal(session.branchId, branch[0].id);
    const headers = { Authorization: 'Bearer ' + session.accessToken };
    const own = await fetch(api + '/branch', {
      headers,
      signal: AbortSignal.timeout(15000),
    });
    const ownBody = await own.json();
    const branches = ownBody.data?.data ?? ownBody.data ?? ownBody;
    assert.ok(own.ok && Array.isArray(branches));
    assert.ok(branches.length === 1 && branches[0].id === branch[0].id);
    const foreign = await fetch(
      api + '/branch/387bc8b3-354a-4dc1-b4fd-c596bd4fd119',
      { headers, signal: AbortSignal.timeout(15000) },
    );
    assert.ok(
      [403, 404].includes(foreign.status),
      'Cross-branch read must be denied',
    );
    console.log(
      JSON.stringify({
        liveLoginVerified: true,
        email,
        initialPassword: password,
        ownBranchOnly: true,
        dalatReadDenied: foreign.status,
      }),
    );
  } catch (e) {
    if (connected && !committed) await c.query('ROLLBACK').catch(() => {});
    let revoked = false;
    if (committed && created) {
      try {
        await c.query('BEGIN');
        await c.query(
          'DELETE FROM "user" WHERE id=$1 AND staff_id=$2 AND email=$3',
          [created.userId, created.staffId, email],
        );
        await c.query(
          "DELETE FROM staff WHERE id=$1 AND branch_id=$2 AND code='DEMO-ADMIN-001'",
          [created.staffId, created.branchId],
        );
        await c.query('COMMIT');
        const remaining = await c.query(
          'SELECT id FROM "user" WHERE id=$1 UNION ALL SELECT id FROM staff WHERE id=$2',
          [created.userId, created.staffId],
        );
        revoked = remaining.rowCount === 0;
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
    await c.end().catch(() => {});
  }
})();
