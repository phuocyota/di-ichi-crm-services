// Isolated PostgreSQL/WASM, real TypeORM transactions, RLS and Nest HTTP.
// Never reads production environment files or connects to deployment databases.
require('ts-node/register');
require('tsconfig-paths/register');
require('reflect-metadata');
const { PGlite } = require('@electric-sql/pglite');
const { PGLiteSocketServer } = require('@electric-sql/pglite-socket');
const { DataSource } = require('typeorm');
const { Test } = require('@nestjs/testing');
const { ValidationPipe, Logger, Global, Module } = require('@nestjs/common');
const { Reflector } = require('@nestjs/core');
const request = require('supertest');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { randomUUID } = require('node:crypto');
const { CRM_ENTITIES, CRM_ENTITY_MAP: E } = require('../src/modules/entities');
const { installBranchSecurity } = require('../src/database/branch-security');
const { BranchScopeModule } = require('../src/common/branch-scope/branch-scope.module');
const { BranchTransactionService } = require('../src/common/branch-scope/branch-transaction.service');
const { BranchScopeInterceptor } = require('../src/common/branch-scope/branch-scope.interceptor');
const { AuthGuard } = require('../src/common/guard/auth.guard');
const { SuccessResponseInterceptor } = require('../src/common/interceptors/success-response.interceptor');
const { WorkShiftsModule } = require('../src/modules/work-shifts/work-shifts.module');
const { WorkspaceRecordEntity } = require('../src/modules/workspace/workspace-record.entity');

(async () => {
  Logger.overrideLogger(false);
  const embedded = new PGlite();
  const socket = new PGLiteSocketServer({ db: embedded, port: 0, host: '127.0.0.1' });
  const originalSecret = process.env.JWT_SECRET;
  let db, app, checks = 0;
  try {
    process.env.JWT_SECRET = 'isolated-work-shifts-test-only';
    await socket.start();
    db = new DataSource({ type: 'postgres', host: '127.0.0.1', port: Number(socket.getServerConn().split(':').pop()), username: 'postgres', database: 'postgres', entities: CRM_ENTITIES, synchronize: true, installExtensions: false, uuidExtension: 'pgcrypto', extra: { max: 1 } });
    await db.initialize();
    const fixtures = {};
    for (const suffix of ['A', 'B']) {
      const branch = await db.getRepository(E.branch).save({ code: suffix, name: suffix, status: 'active' });
      for (const type of ['ADMIN', 'TEACHER']) {
        const staff = await db.getRepository(E.staff).save({ scopeBranchId: branch.id, branchId: branch.id, code: suffix + type, name: type, type, status: 'active' });
        const account = await db.getRepository(E.userAccount).save({ scopeBranchId: branch.id, staffId: staff.id, email: suffix + type + '@test.local', passwordHash: 'unused', status: 'ACTIVE' });
        fixtures[suffix + type] = jwt.sign({ userId: account.id, userType: type, branchId: branch.id, tokenVersion: 0 }, process.env.JWT_SECRET);
      }
      fixtures[suffix] = branch.id;
    }
    await installBranchSecurity({ query: (sql, params) => db.query(sql, params) }, db.entityMetadatas.map(metadata => metadata.tableName));
    await db.query('CREATE ROLE shifts_app NOSUPERUSER NOBYPASSRLS');
    await db.query('GRANT USAGE ON SCHEMA public TO shifts_app');
    await db.query('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO shifts_app');
    await db.query('SET ROLE shifts_app');
    class TestDatabaseModule {}
    Global()(TestDatabaseModule);
    Module({ providers: [{ provide: DataSource, useValue: db }], exports: [DataSource] })(TestDatabaseModule);
    const module = await Test.createTestingModule({ imports: [TestDatabaseModule, BranchScopeModule, WorkShiftsModule] }).compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalGuards(new AuthGuard(new Reflector(), db));
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
    app.useGlobalInterceptors(new BranchScopeInterceptor(module.get(BranchTransactionService)), new SuccessResponseInterceptor());
    await app.init();
    const call = async (method, branchId, token, body, status = 200) => {
      let pending = request(app.getHttpServer())[method]('/work-shifts/branches/' + branchId);
      if (token) pending = pending.set('Authorization', 'Bearer ' + token);
      if (body) pending = pending.send(body);
      const response = await pending;
      assert.equal(response.status, status, JSON.stringify(response.body)); checks++;
      return response.body.data;
    };
    await call('get', fixtures.A, null, null, 401);
    await call('get', fixtures.A, fixtures.ATEACHER, null, 403);
    await call('get', fixtures.B, fixtures.AADMIN, null, 403);
    await call('get', 'invalid', fixtures.AADMIN, null, 400);
    const initial = await call('get', fixtures.A, fixtures.AADMIN);
    assert.equal(initial.revision, 0); assert.equal(initial.saved, false); assert.equal(initial.shifts.length, 2); checks++;
    const extra = { id: randomUUID(), name: 'Ca chiều', start: '14:00', end: '18:00' };
    const body = { revision: initial.revision, shifts: [...initial.shifts, extra] };
    const saved = await call('put', fixtures.A, fixtures.AADMIN, body);
    assert.equal(saved.revision, 1); assert.equal(saved.saved, true); checks++;
    assert.deepEqual((await call('get', fixtures.A, fixtures.AADMIN)).shifts, body.shifts); checks++;
    assert.equal((await call('get', fixtures.B, fixtures.BADMIN)).shifts.length, 2); checks++;
    await call('put', fixtures.A, fixtures.AADMIN, body, 409);
    await call('put', fixtures.B, fixtures.AADMIN, body, 403);
    await call('put', fixtures.A, fixtures.AADMIN, { ...body, revision: 1, shifts: initial.shifts }, 400);
    for (const patch of [{ name: ' ' }, { name: 'Ca sáng' }, { start: '25:00' }, { start: '19:00' }, { managerId: randomUUID() }]) {
      await call('put', fixtures.A, fixtures.AADMIN, { revision: 1, shifts: [...initial.shifts, { ...extra, ...patch }] }, 400);
    }
    const updated = await call('put', fixtures.A, fixtures.AADMIN, { revision: 1, shifts: [...initial.shifts, { ...extra, end: '19:00' }] });
    assert.equal(updated.revision, 2); checks++;
    // A failure after the configuration write must roll back both config and audit.
    await db.query('RESET ROLE');
    await db.query('ALTER TABLE audit_log ADD CONSTRAINT reject_shifts_test CHECK (entity_type <> \'work-shifts\') NOT VALID');
    await db.query('SET ROLE shifts_app');
    await call('put', fixtures.A, fixtures.AADMIN, { revision: 2, shifts: updated.shifts }, 500);
    assert.equal((await call('get', fixtures.A, fixtures.AADMIN)).revision, 2); checks++;
    await db.query('RESET ROLE');
    await db.query('ALTER TABLE audit_log DROP CONSTRAINT reject_shifts_test');
    assert.equal(await db.getRepository(E.auditLog).countBy({ entityType: 'work-shifts' }), 2); checks++;
    assert.equal(await db.getRepository(WorkspaceRecordEntity).countBy({ kind: 'work-shifts' }), 1); checks++;
    console.log(`PASS: ${checks} checks: real HTTP/SQL persistence, defaults, extra shifts, branch/RLS isolation, roles, DTO validation, revision conflicts and transaction rollback.`);
  } finally {
    await app?.close();
    if (db?.isInitialized) await db.destroy();
    await socket.stop(); await embedded.close();
    if (originalSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = originalSecret;
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
