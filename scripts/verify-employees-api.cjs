// Real Nest HTTP, PostgreSQL/WASM transactions and RLS. No production config.
require('ts-node/register'); require('tsconfig-paths/register'); require('reflect-metadata');
const { PGlite } = require('@electric-sql/pglite');
const { PGLiteSocketServer } = require('@electric-sql/pglite-socket');
const { DataSource } = require('typeorm');
const { Test } = require('@nestjs/testing');
const { ValidationPipe, Global, Module } = require('@nestjs/common');
const { Reflector } = require('@nestjs/core');
const request = require('supertest');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { compare } = require('bcryptjs');
const { CRM_ENTITIES, CRM_ENTITY_MAP: E } = require('../src/modules/entities');
const { installBranchSecurity } = require('../src/database/branch-security');
const { BranchScopeModule } = require('../src/common/branch-scope/branch-scope.module');
const { BranchTransactionService } = require('../src/common/branch-scope/branch-transaction.service');
const { BranchScopeInterceptor } = require('../src/common/branch-scope/branch-scope.interceptor');
const { AuthGuard } = require('../src/common/guard/auth.guard');
const { SuccessResponseInterceptor } = require('../src/common/interceptors/success-response.interceptor');
const { SystemSettingsModule } = require('../src/modules/system-settings/system-settings.module');
const { sanitizeData } = require('../src/common/utils/sanitize-data.util');

(async () => {
  const embedded = new PGlite();
  const socket = new PGLiteSocketServer({ db: embedded, port: 0, host: '127.0.0.1' });
  const originalSecret = process.env.JWT_SECRET;
  let db, app, checks = 0;
  try {
    process.env.JWT_SECRET = 'isolated-employees-tests-only';
    await socket.start();
    db = new DataSource({ type: 'postgres', host: '127.0.0.1', port: Number(socket.getServerConn().split(':').pop()), username: 'postgres', database: 'postgres', entities: CRM_ENTITIES, synchronize: true, installExtensions: false, uuidExtension: 'pgcrypto', extra: { max: 1 } });
    await db.initialize();
    await db.query('CREATE UNIQUE INDEX uq_user_email_normalized ON "user" (LOWER(BTRIM(email)))');
    const fixtures = {};
    for (const suffix of ['A', 'B']) {
      const branch = await db.getRepository(E.branch).save({ code: suffix, name: suffix, status: 'active' });
      fixtures[suffix] = branch.id;
      for (const type of ['ADMIN', 'TEACHER']) {
        const staff = await db.getRepository(E.staff).save({ scopeBranchId: branch.id, branchId: branch.id, code: suffix + type, name: type, type, status: 'active' });
        const account = await db.getRepository(E.userAccount).save({ scopeBranchId: branch.id, staffId: staff.id, email: suffix + type + '@test.local', passwordHash: 'unused', status: 'ACTIVE' });
        fixtures[suffix + type] = jwt.sign({ userId: account.id, userType: type, branchId: branch.id, tokenVersion: 0 }, process.env.JWT_SECRET);
        fixtures[suffix + type + 'StaffId'] = staff.id;
      }
    }
    await installBranchSecurity({ query: (sql, values) => db.query(sql, values) }, db.entityMetadatas.map(m => m.tableName));
    await db.query('CREATE ROLE employees_app NOSUPERUSER NOBYPASSRLS');
    await db.query('GRANT USAGE ON SCHEMA public TO employees_app');
    await db.query('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO employees_app');
    await db.query('SET ROLE employees_app');
    class TestDatabaseModule {}
    Global()(TestDatabaseModule);
    Module({ providers: [{ provide: DataSource, useValue: db }], exports: [DataSource] })(TestDatabaseModule);
    const module = await Test.createTestingModule({ imports: [TestDatabaseModule, BranchScopeModule, SystemSettingsModule] }).compile();
    const transactions = module.get(BranchTransactionService);
    app = module.createNestApplication({ logger: false });
    app.useGlobalGuards(new AuthGuard(new Reflector(), db));
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
    app.useGlobalInterceptors(new BranchScopeInterceptor(transactions), new SuccessResponseInterceptor());
    await app.init();
    const call = async (method, route, body, expected = 200, token = fixtures.AADMIN) => {
      let pending = request(app.getHttpServer())[method]('/system-settings' + route);
      if (token) pending = pending.set('Authorization', 'Bearer ' + token);
      if (body) pending = pending.send(body);
      const response = await pending;
      assert.equal(response.status, expected, JSON.stringify(response.body)); checks++;
      return response.body.data;
    };
    const profile = { branchId: fixtures.A, code: 'NV-NO-MAIL', name: 'Profile', type: 'KINH_DOANH', status: 'active', accountStatus: 'ACTIVE', roleIds: [] };
    await call('post', '/employees', profile, 401, null);
    await call('post', '/employees', profile, 403, fixtures.ATEACHER);
    const created = await call('post', '/employees', profile, 201);
    assert.equal(created.accountId, null); checks++;
    await call('patch', '/employees/' + created.id, { ...profile, name: 'Updated Profile' });
    let snapshot = await call('get', '');
    assert.equal(snapshot.staff.find(row => row.id === created.id).name, 'Updated Profile'); checks++;
    const withMail = { ...profile, name: 'With account', email: ' Employee.Api@Test.local ' };
    const linked = await call('patch', '/employees/' + created.id, withMail);
    assert.ok(linked.accountId); assert.equal(linked.credentials.email, 'employee.api@test.local'); checks++;
    const account = await transactions.run(fixtures.A, () => db.getRepository(E.userAccount).createQueryBuilder('a').addSelect('a.passwordHash').where('a.id = :id', { id: linked.accountId }).getOneOrFail());
    assert.equal(await compare(linked.credentials.password, account.passwordHash), true); checks++;
    assert.equal(account.staffId, created.id); checks++;
    snapshot = await call('get', '');
    assert.ok(!JSON.stringify(snapshot).includes(linked.credentials.password)); checks++;
    assert.ok(!JSON.stringify(sanitizeData(linked)).includes(linked.credentials.password)); checks++;
    const countBefore = snapshot.staff.length;
    await call('post', '/employees', { ...withMail, code: 'DUP', email: 'EMPLOYEE.API@test.local' }, 409);
    assert.equal((await call('get', '')).staff.length, countBefore); checks++;
    await call('post', '/employees', { ...profile, code: 'TEACHER-NO-MAIL', type: 'TEACHER' }, 400);
    await call('post', '/employees', { ...profile, code: 'BAD-MAIL', email: 'bad-email' }, 400);
    await call('delete', '/employees/' + created.id, null, 404, fixtures.BADMIN);
    await call('delete', '/employees/' + fixtures.AADMINStaffId, null, 400);
    const oldToken = jwt.sign({ userId: account.id, userType: 'KINH_DOANH', branchId: fixtures.A, tokenVersion: 0 }, process.env.JWT_SECRET);
    // Force the audit insert to fail and prove the profile/account changes roll back.
    await db.query('RESET ROLE');
    await db.query("ALTER TABLE audit_log ADD CONSTRAINT reject_employee_delete_test CHECK (action <> 'staff.delete') NOT VALID");
    await db.query('SET ROLE employees_app');
    await call('delete', '/employees/' + created.id, null, 500);
    assert.ok((await call('get', '')).staff.some(row => row.id === created.id)); checks++;
    const active = await transactions.run(fixtures.A, () => db.getRepository(E.userAccount).findOneByOrFail({ id: account.id }));
    assert.equal(active.status, 'ACTIVE'); assert.equal(active.tokenVersion, 0); checks++;
    await db.query('RESET ROLE'); await db.query('ALTER TABLE audit_log DROP CONSTRAINT reject_employee_delete_test'); await db.query('SET ROLE employees_app');
    const removed = await call('delete', '/employees/' + created.id);
    assert.equal(removed.accountDisabled, true); checks++;
    snapshot = await call('get', '');
    assert.ok(!snapshot.staff.some(row => row.id === created.id)); checks++;
    const deleted = await transactions.run(fixtures.A, () => db.getRepository(E.staff).findOneByOrFail({ id: created.id }));
    const disabled = await transactions.run(fixtures.A, () => db.getRepository(E.userAccount).findOneByOrFail({ id: account.id }));
    assert.ok(deleted.deletedAt); assert.equal(disabled.status, 'INACTIVE'); assert.equal(disabled.tokenVersion, 1); checks++;
    await call('get', '', null, 401, oldToken);
    await call('delete', '/employees/' + created.id, null, 404);
    const plain = await call('post', '/employees', { ...profile, code: 'PROFILE-DELETE' }, 201);
    assert.equal((await call('delete', '/employees/' + plain.id)).accountDisabled, false); checks++;
    assert.ok(snapshot.auditLogs.some(row => row.entityId === created.id && row.action === 'staff.delete')); checks++;
    console.log(`PASS: ${checks} employee API checks: HTTP/SQL CRUD, optional email, automatic account, password verification/redaction, duplicate rollback, self/cross-branch protection, soft deletion, token invalidation and audit rollback.`);
  } finally {
    await app?.close(); if (db?.isInitialized) await db.destroy();
    await socket.stop(); await embedded.close();
    if (originalSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = originalSecret;
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
