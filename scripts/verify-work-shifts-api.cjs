// Isolated PostgreSQL/WASM, real TypeORM transactions, RLS and Nest HTTP.
// Never reads production environment files or connects to deployment databases.
require('ts-node/register');
require('tsconfig-paths/register');
require('reflect-metadata');
const { HTTP_GLOBAL_PROVIDERS, configureHttpApplication } = require('../src/common/http-pipeline');
const { PGlite } = require('@electric-sql/pglite');
const { PGLiteSocketServer } = require('@electric-sql/pglite-socket');
const { DataSource } = require('typeorm');
const { Test } = require('@nestjs/testing');
const { Logger, Global, Module } = require('@nestjs/common');
const request = require('supertest');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { randomUUID } = require('node:crypto');
const { CRM_ENTITIES, CRM_ENTITY_MAP: E } = require('../src/modules/entities');
const { installBranchSecurity } = require('../src/database/branch-security');
const { BranchScopeModule } = require('../src/common/branch-scope/branch-scope.module');
const { BranchTransactionService } = require('../src/common/branch-scope/branch-transaction.service');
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
    // Quyền ghi phân lịch chỉ cấp qua vai trò hr_scheduler; ADMIN không có vai trò chỉ được xem.
    const assignPermission = await db.getRepository(E.permission).save({ code: 'workShift.assign', name: 'Phân nhân viên vào ca làm (HRM)' });
    const schedulerRole = await db.getRepository(E.role).save({ code: 'hr_scheduler', name: 'Nhân sự phân lịch' });
    await db.getRepository(E.rolePermission).save({ roleId: schedulerRole.id, permissionId: assignPermission.id });
    // super_hrm: vai trò toàn cục, tài khoản thuộc cơ sở B nhưng phân lịch được mọi cơ sở.
    const superHrmRole = await db.getRepository(E.role).save({ code: 'super_hrm', name: 'Nhân sự phân lịch toàn hệ thống' });
    await db.getRepository(E.rolePermission).save({ roleId: superHrmRole.id, permissionId: assignPermission.id });
    for (const suffix of ['A', 'B']) {
      const branch = await db.getRepository(E.branch).save({ code: suffix, name: suffix, status: 'active' });
      for (const type of ['ADMIN', 'TEACHER']) {
        const staff = await db.getRepository(E.staff).save({ scopeBranchId: branch.id, branchId: branch.id, code: suffix + type, name: type, type, status: 'active' });
        const account = await db.getRepository(E.userAccount).save({ scopeBranchId: branch.id, staffId: staff.id, email: suffix + type + '@test.local', passwordHash: 'unused', status: 'ACTIVE' });
        fixtures[suffix + type] = jwt.sign({ userId: account.id, userType: type, branchId: branch.id, tokenVersion: 0 }, process.env.JWT_SECRET);
        if (type === 'ADMIN') await db.getRepository(E.userRole).save({ scopeBranchId: branch.id, userId: account.id, roleId: schedulerRole.id });
      }
      const viewerStaff = await db.getRepository(E.staff).save({ scopeBranchId: branch.id, branchId: branch.id, code: suffix + 'VIEWER', name: 'Viewer', type: 'ADMIN', status: 'active' });
      const viewerAccount = await db.getRepository(E.userAccount).save({ scopeBranchId: branch.id, staffId: viewerStaff.id, email: suffix + 'VIEWER@test.local', passwordHash: 'unused', status: 'ACTIVE' });
      fixtures[suffix + 'VIEWER'] = jwt.sign({ userId: viewerAccount.id, userType: 'ADMIN', branchId: branch.id, tokenVersion: 0 }, process.env.JWT_SECRET);
      fixtures[suffix] = branch.id;
      if (suffix === 'B') {
        const hrmStaff = await db.getRepository(E.staff).save({ scopeBranchId: branch.id, branchId: branch.id, code: 'BSUPERHRM', name: 'Super HRM', type: 'KINH_DOANH', status: 'active' });
        const hrmAccount = await db.getRepository(E.userAccount).save({ scopeBranchId: branch.id, staffId: hrmStaff.id, email: 'BSUPERHRM@test.local', passwordHash: 'unused', status: 'ACTIVE' });
        await db.getRepository(E.userRole).save({ scopeBranchId: branch.id, userId: hrmAccount.id, roleId: superHrmRole.id });
        fixtures.BSUPERHRM = jwt.sign({ userId: hrmAccount.id, userType: 'KINH_DOANH', branchId: branch.id, tokenVersion: 0 }, process.env.JWT_SECRET);
        fixtures.BSUPERHRM_USER = hrmAccount.id;
        // SUPER_HRM chỉ có `user`: không nhân sự, không chi nhánh (scope NULL).
        const hrmOnly = await db.getRepository(E.userAccount).save({ email: 'HRMONLY@test.local', passwordHash: 'unused', status: 'ACTIVE' });
        await db.getRepository(E.userRole).save({ userId: hrmOnly.id, roleId: superHrmRole.id });
        fixtures.HRMONLY = jwt.sign({ userId: hrmOnly.id, userType: 'SUPER_HRM', tokenVersion: 0 }, process.env.JWT_SECRET);
        fixtures.HRMONLY_USER = hrmOnly.id;
      }
      fixtures[suffix + 'EMPLOYEES'] = [];
      for (let i = 0; i < 2; i++) {
        const staff = await db.getRepository(E.staff).save({ scopeBranchId: branch.id, branchId: branch.id, code: suffix + 'SALE' + i, name: suffix + ' Sale ' + i, type: 'KINH_DOANH', status: 'active' });
        fixtures[suffix + 'EMPLOYEES'].push(staff.id);
      }
    }
    await installBranchSecurity({ query: (sql, params) => db.query(sql, params) }, db.entityMetadatas.map(metadata => metadata.tableName));
    await db.query('CREATE ROLE shifts_app NOSUPERUSER NOBYPASSRLS');
    await db.query('GRANT USAGE ON SCHEMA public TO shifts_app');
    await db.query('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO shifts_app');
    await db.query('SET ROLE shifts_app');
    class TestDatabaseModule {}
    Global()(TestDatabaseModule);
    Module({ providers: [{ provide: DataSource, useValue: db }], exports: [DataSource] })(TestDatabaseModule);
    const module = await Test.createTestingModule({ providers: [...HTTP_GLOBAL_PROVIDERS], imports: [TestDatabaseModule, BranchScopeModule, WorkShiftsModule] }).compile();
    app = module.createNestApplication({ logger: false });
    configureHttpApplication(app);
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
    assert.equal(initial.revision, 0); assert.equal(initial.saved, false); assert.equal(initial.shifts.length, 2); assert.equal(initial.canAssign, true); checks++;
    // Admin không có vai trò phân lịch: chỉ xem.
    assert.equal((await call('get', fixtures.A, fixtures.AVIEWER)).canAssign, false); checks++;
    await call('put', fixtures.A, fixtures.AVIEWER, { revision: initial.revision, shifts: initial.shifts }, 403);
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
    // Dùng cùng endpoint và cùng bản ghi ca làm để kiểm chứng luồng phân lịch.
    const yesterday = new Date(Date.now() + 7 * 3600000 - 86400000).toISOString().slice(0, 10);
    const assignment = { id: randomUUID(), branchId: fixtures.A, personId: fixtures.AEMPLOYEES[0], kind: 'employee', employeeType: 'sale', shiftId: initial.shifts[0].id, date: yesterday, start: '07:30', end: '13:30', personName: 'spoofed' };
    const payload = snapshot => ({ revision: snapshot.revision, shifts: snapshot.shifts, roster: { assignments: snapshot.roster.assignments, attendance: snapshot.roster.attendance, preferences: snapshot.roster.preferences } });
    let rosterSaved = await call('put', fixtures.A, fixtures.AADMIN, { revision: 2, shifts: updated.shifts, roster: { assignments: [assignment], attendance: [], preferences: [] } });
    assert.equal(rosterSaved.revision, 3);
    assert.equal(rosterSaved.roster.assignments[0].personName, 'A Sale 0'); checks++;
    assert.deepEqual((await call('get', fixtures.A, fixtures.AADMIN)).roster, rosterSaved.roster); checks++;
    assert.equal((await call('get', fixtures.B, fixtures.BADMIN)).roster.assignments.length, 0); checks++;
    await call('put', fixtures.A, fixtures.AADMIN, { ...payload(rosterSaved), revision: 2 }, 409);
    await call('put', fixtures.A, fixtures.AADMIN, { ...payload(rosterSaved), roster: { ...payload(rosterSaved).roster, assignments: [{ ...assignment, branchId: fixtures.B }] } }, 400);
    await call('put', fixtures.A, fixtures.AADMIN, { ...payload(rosterSaved), roster: { ...payload(rosterSaved).roster, assignments: [{ ...assignment, personId: fixtures.BEMPLOYEES[0] }] } }, 400);
    await call('put', fixtures.A, fixtures.AADMIN, { ...payload(rosterSaved), roster: { ...payload(rosterSaved).roster, assignments: [{ ...assignment, shiftId: randomUUID() }] } }, 400);
    await call('put', fixtures.A, fixtures.AADMIN, { ...payload(rosterSaved), roster: { ...payload(rosterSaved).roster, assignments: [{ ...assignment, date: '2026-02-30' }] } }, 400);
    await call('put', fixtures.A, fixtures.AADMIN, { ...payload(rosterSaved), roster: { ...payload(rosterSaved).roster, assignments: [assignment, { ...assignment, id: randomUUID() }] } }, 409);
    await call('put', fixtures.A, fixtures.AADMIN, { ...payload(rosterSaved), roster: { ...payload(rosterSaved).roster, preferences: [{ personId: assignment.personId, branchId: fixtures.A, date: yesterday, shiftId: 'OFF' }] } }, 400);
    await call('put', fixtures.A, fixtures.AADMIN, { ...payload(rosterSaved), roster: { ...payload(rosterSaved).roster, audit: [] } }, 400);
    await call('put', fixtures.A, fixtures.AADMIN, { ...payload(rosterSaved), roster: { ...payload(rosterSaved).roster, attendance: [{ assignmentId: assignment.id, source: 'admin', checkIn: yesterday + 'T07:30:00+07:00', checkOut: yesterday + 'T13:30:00+07:00', note: '' }] } }, 400);
    rosterSaved = await call('put', fixtures.A, fixtures.AADMIN, { ...payload(rosterSaved), roster: { ...payload(rosterSaved).roster, preferences: [{ personId: fixtures.AEMPLOYEES[1], branchId: fixtures.A, date: yesterday, shiftId: 'OFF' }], attendance: [{ assignmentId: assignment.id, source: 'admin', checkIn: yesterday + 'T07:30:00+07:00', checkOut: yesterday + 'T13:30:00+07:00', note: 'Admin correction' }] } });
    assert.equal(rosterSaved.roster.attendance.length, 1); assert.equal(rosterSaved.roster.preferences.length, 1); checks++;
    // Client cũ chỉ sửa giờ ca phải giữ nguyên phân lịch/OFF/chấm công đã có.
    let configOnly = await call('put', fixtures.A, fixtures.AADMIN, { revision: rosterSaved.revision, shifts: rosterSaved.shifts });
    assert.deepEqual(configOnly.roster, rosterSaved.roster); checks++;
    // Bộ lọc trả projection riêng; snapshot gốc vẫn đủ ca để lưu an toàn.
    const earlierDate = new Date(Date.parse(yesterday) - 86400000).toISOString().slice(0, 10);
    const hiddenAssignment = { ...assignment, id: randomUUID(), date: earlierDate };
    configOnly = await call('put', fixtures.A, fixtures.AADMIN, { ...payload(configOnly), roster: { ...payload(configOnly).roster, assignments: [assignment, hiddenAssignment] } });
    const filtered = await call('get', fixtures.A + '?fromDate=' + yesterday + '&toDate=' + yesterday + '&search=A%20Sale%200', fixtures.AADMIN);
    assert.deepEqual(filtered.view.assignmentIds, [assignment.id]); checks++;
    assert.equal(filtered.roster.assignments.length, 2); checks++;
    const noResults = await call('get', fixtures.A + '?search=not-found', fixtures.AADMIN);
    assert.deepEqual(noResults.view.assignmentIds, []); assert.deepEqual(noResults.view.personIds, []); checks++;
    await call('get', fixtures.A + '?fromDate=2026-02-30', fixtures.AADMIN, null, 400);
    await call('get', fixtures.A + '?fromDate=2026-11-15&toDate=2026-11-09', fixtures.AADMIN, null, 400);
    configOnly = await call('put', fixtures.A, fixtures.AADMIN, payload(filtered));
    assert.equal(configOnly.roster.assignments.length, 2); checks++;
    const replaced = { ...payload(configOnly), roster: { assignments: [{ ...assignment, personId: fixtures.AEMPLOYEES[1], originalPersonId: assignment.personId, replacementReason: 'Replacement' }], attendance: [], preferences: [] } };
    rosterSaved = await call('put', fixtures.A, fixtures.AADMIN, replaced);
    assert.equal(rosterSaved.roster.assignments[0].personId, fixtures.AEMPLOYEES[1]); checks++;
    let cleared = await call('put', fixtures.A, fixtures.AADMIN, { ...payload(rosterSaved), roster: { assignments: [], attendance: [], preferences: [] } });
    assert.equal(cleared.roster.assignments.length, 0); checks++;
    // Endpoint thao tác đơn lẻ: phân ca, đổi ca, thay người, nghỉ phép.
    const act = async (method, path, token, body, status = method === 'post' ? 201 : 200) => {
      let pending = request(app.getHttpServer())[method]('/work-shifts/branches/' + fixtures.A + path);
      if (token) pending = pending.set('Authorization', 'Bearer ' + token);
      if (body) pending = pending.send(body);
      const response = await pending;
      assert.equal(response.status, status, JSON.stringify(response.body)); checks++;
      return response.body.data;
    };
    const [e0, e1] = fixtures.AEMPLOYEES;
    const [morning, evening] = cleared.shifts;
    const assignBody = (revision, personId = e0, shiftId = morning.id) => ({ revision, assignments: [{ personId, date: yesterday, shiftId, employeeType: 'sale' }] });
    await act('post', '/employee-assignments', fixtures.ATEACHER, assignBody(cleared.revision), 403);
    await act('post', '/employee-assignments', fixtures.AVIEWER, assignBody(cleared.revision), 403);
    await act('post', '/employee-assignments', fixtures.AADMIN, assignBody(cleared.revision - 1), 409);
    await act('post', '/employee-assignments', fixtures.AADMIN, assignBody(cleared.revision, e0, randomUUID()), 400);
    await act('post', '/employee-assignments', fixtures.AADMIN, assignBody(cleared.revision, fixtures.BEMPLOYEES[0]), 400);
    let acted = await act('post', '/employee-assignments', fixtures.AADMIN, assignBody(cleared.revision));
    assert.equal(acted.revision, cleared.revision + 1);
    const target = acted.roster.assignments[0];
    assert.equal(target.start, morning.start); assert.equal(target.personName, 'A Sale 0'); checks++;
    await act('post', '/employee-assignments', fixtures.AADMIN, assignBody(acted.revision), 409);
    acted = await act('post', '/assignments/' + target.id + '/swap-shift', fixtures.AADMIN, { revision: acted.revision, shiftId: evening.id });
    assert.equal(acted.roster.assignments[0].shiftId, evening.id); assert.equal(acted.roster.assignments[0].start, evening.start); checks++;
    await act('post', '/assignments/' + target.id + '/swap-shift', fixtures.AADMIN, { revision: acted.revision, shiftId: evening.id }, 400);
    await act('post', '/assignments/' + randomUUID() + '/swap-shift', fixtures.AADMIN, { revision: acted.revision, shiftId: morning.id }, 404);
    await act('post', '/assignments/' + target.id + '/replace', fixtures.AADMIN, { revision: acted.revision, personId: e1 }, 400);
    await act('post', '/assignments/' + target.id + '/replace', fixtures.AADMIN, { revision: acted.revision, personId: fixtures.BEMPLOYEES[0], reason: 'x' }, 400);
    acted = await act('post', '/assignments/' + target.id + '/replace', fixtures.AADMIN, { revision: acted.revision, personId: e1, reason: 'Nghỉ ốm' });
    assert.equal(acted.roster.assignments[0].personId, e1); assert.equal(acted.roster.assignments[0].originalPersonId, e0);
    assert.equal(acted.roster.assignments[0].personName, 'A Sale 1'); checks++;
    await act('post', '/day-offs', fixtures.AADMIN, { revision: acted.revision, personId: e1, date: yesterday }, 409);
    acted = await act('post', '/day-offs', fixtures.AADMIN, { revision: acted.revision, personId: e0, date: yesterday });
    assert.equal(acted.roster.preferences.length, 1); checks++;
    await act('post', '/day-offs', fixtures.AADMIN, { revision: acted.revision, personId: e0, date: yesterday }, 409);
    acted = await act('delete', '/day-offs?revision=' + acted.revision + '&personId=' + e0 + '&date=' + yesterday, fixtures.AADMIN);
    assert.equal(acted.roster.preferences.length, 0); checks++;
    await act('delete', '/day-offs?revision=' + acted.revision + '&personId=' + e0 + '&date=' + yesterday, fixtures.AADMIN, null, 404);
    // Lịch đã chấm công không được đổi ca / thay người.
    acted = await call('put', fixtures.A, fixtures.AADMIN, { revision: acted.revision, shifts: acted.shifts, roster: { assignments: acted.roster.assignments, attendance: [{ assignmentId: target.id, source: 'admin', checkIn: yesterday + 'T13:30:00+07:00', checkOut: yesterday + 'T19:00:00+07:00', note: 'Admin' }], preferences: [] } });
    await act('post', '/assignments/' + target.id + '/swap-shift', fixtures.AADMIN, { revision: acted.revision, shiftId: morning.id }, 409);
    await act('post', '/assignments/' + target.id + '/replace', fixtures.AADMIN, { revision: acted.revision, personId: e0, reason: 'x' }, 409);
    await act('delete', '/assignments/' + target.id + '?revision=' + acted.revision, fixtures.AVIEWER, null, 403);
    acted = await act('delete', '/assignments/' + target.id + '?revision=' + acted.revision, fixtures.AADMIN);
    assert.equal(acted.roster.assignments.length, 0); assert.equal(acted.roster.attendance.length, 0); checks++;
    cleared = acted;
    const auditsBeforeFailure = await db.getRepository(E.auditLog).countBy({ entityType: 'work-shifts' });
    // A failure after the configuration write must roll back both config and audit.
    await db.query('RESET ROLE');
    await db.query('ALTER TABLE audit_log ADD CONSTRAINT reject_shifts_test CHECK (entity_type <> \'work-shifts\') NOT VALID');
    await db.query('SET ROLE shifts_app');
    await call('put', fixtures.A, fixtures.AADMIN, { revision: cleared.revision, shifts: cleared.shifts, roster: { assignments: [assignment], attendance: [], preferences: [] } }, 500);
    const rolledBack = await call('get', fixtures.A, fixtures.AADMIN);
    assert.equal(rolledBack.revision, cleared.revision); assert.equal(rolledBack.roster.assignments.length, 0); checks++;
    await db.query('RESET ROLE');
    await db.query('ALTER TABLE audit_log DROP CONSTRAINT reject_shifts_test');
    assert.equal(await db.getRepository(E.auditLog).countBy({ entityType: 'work-shifts' }), auditsBeforeFailure); checks++;
    assert.equal(await db.getRepository(WorkspaceRecordEntity).countBy({ kind: 'work-shifts' }), 1); checks++;
    assert.equal(await db.getRepository(WorkspaceRecordEntity).countBy({ kind: 'work-schedule' }), 0); checks++;
    // super_hrm dưới RLS thật: vai trò toàn cục không đọc được trong phạm vi chi nhánh.
    await db.query('SET ROLE shifts_app');
    assert.equal((await db.query(`SELECT scope_branch_id FROM role WHERE code='super_hrm'`))[0].scope_branch_id, null); checks++;
    // Admin cơ sở không thấy vai trò super_hrm nên không gán được (BranchWriteGuard chặn tham chiếu).
    await db.query('BEGIN');
    await db.query("SELECT set_config('crm.branch_id',$1,true)", [fixtures.B]);
    assert.equal((await db.query(`SELECT id FROM role WHERE code='super_hrm'`)).length, 0); checks++;
    assert.equal((await db.query(`SELECT id FROM role WHERE code='hr_scheduler'`)).length, 1); checks++;
    await db.query('ROLLBACK');
    const listBranches = async (token) => {
      const response = await request(app.getHttpServer()).get('/work-shifts/branches').set('Authorization', 'Bearer ' + token);
      assert.equal(response.status, 200, JSON.stringify(response.body)); checks++;
      return response.body.data;
    };
    const everywhere = await listBranches(fixtures.BSUPERHRM);
    assert.equal(everywhere.allBranches, true); assert.deepEqual(everywhere.branches.map(b => b.id).sort(), [fixtures.A, fixtures.B].sort()); checks++;
    const ownOnly = await listBranches(fixtures.BADMIN);
    assert.equal(ownOnly.allBranches, false); assert.deepEqual(ownOnly.branches.map(b => b.id), [fixtures.B]); checks++;
    const crossView = await call('get', fixtures.A, fixtures.BSUPERHRM);
    assert.equal(crossView.canAssign, true); assert.equal(crossView.branchId, fixtures.A); checks++;
    const homeView = await call('get', fixtures.B, fixtures.BSUPERHRM);
    assert.equal(homeView.canAssign, true); checks++;
    await call('get', fixtures.A, fixtures.BADMIN, null, 403);
    const crossSaved = await act('post', '/employee-assignments', fixtures.BSUPERHRM, assignBody(crossView.revision, e0, morning.id));
    assert.equal(crossSaved.revision, crossView.revision + 1);
    assert.equal(crossSaved.roster.assignments.at(-1).branchId, fixtures.A); assert.equal(crossSaved.roster.assignments.at(-1).personName, 'A Sale 0'); checks++;
    // Nhân viên cơ sở khác vẫn bị chặn khi phân vào cơ sở A.
    await act('post', '/employee-assignments', fixtures.BSUPERHRM, assignBody(crossSaved.revision, fixtures.BEMPLOYEES[0]), 400);
    await db.query('RESET ROLE');
    const crossAudit = await db.getRepository(E.auditLog).findOneOrFail({ where: { entityType: 'work-shifts', createdBy: fixtures.BSUPERHRM_USER } });
    assert.equal(crossAudit.scopeBranchId, fixtures.A); assert.equal(crossAudit.actorUserId, null); checks++;
    assert.equal(await db.getRepository(WorkspaceRecordEntity).countBy({ kind: 'work-shifts', scopeBranchId: fixtures.B }), 0); checks++;
    // SUPER_HRM không chi nhánh dưới RLS thật: mọi cơ sở, chỉ route phân lịch.
    await db.query('SET ROLE shifts_app');
    const hrmList = await listBranches(fixtures.HRMONLY);
    assert.equal(hrmList.allBranches, true); assert.equal(hrmList.homeBranchId, null); assert.deepEqual(hrmList.branches.map(b => b.id).sort(), [fixtures.A, fixtures.B].sort()); checks++;
    assert.equal((await call('get', fixtures.B, fixtures.HRMONLY)).canAssign, true); checks++;
    const hrmView = await call('get', fixtures.A, fixtures.HRMONLY);
    assert.equal(hrmView.canAssign, true); assert.equal(hrmView.branchId, fixtures.A); checks++;
    const hrmSaved = await act('post', '/employee-assignments', fixtures.HRMONLY, assignBody(hrmView.revision, e1, morning.id));
    assert.equal(hrmSaved.revision, hrmView.revision + 1); assert.equal(hrmSaved.roster.assignments.at(-1).branchId, fixtures.A); checks++;
    await act('post', '/employee-assignments', fixtures.HRMONLY, assignBody(hrmSaved.revision, fixtures.BEMPLOYEES[0]), 400);
    const hrmSelf = await request(app.getHttpServer()).get('/work-shifts/me/today').set('Authorization', 'Bearer ' + fixtures.HRMONLY);
    assert.equal(hrmSelf.status, 403, JSON.stringify(hrmSelf.body)); checks++;
    const forged = jwt.sign({ userId: fixtures.HRMONLY_USER, userType: 'SUPER_HRM', branchId: fixtures.B, tokenVersion: 0 }, process.env.JWT_SECRET);
    await call('get', fixtures.A, forged, null, 401);
    await db.query('RESET ROLE');
    const hrmAudit = await db.getRepository(E.auditLog).findOneOrFail({ where: { entityType: 'work-shifts', createdBy: fixtures.HRMONLY_USER } });
    assert.equal(hrmAudit.scopeBranchId, fixtures.A); assert.equal(hrmAudit.actorUserId, null); checks++;
    console.log(`PASS: ${checks} checks: real HTTP/SQL persistence, defaults, extra shifts, branch/RLS isolation, roles, super_hrm cross-branch, DTO validation, revision conflicts and transaction rollback.`);
  } finally {
    await app?.close();
    if (db?.isInitialized) await db.destroy();
    await socket.stop(); await embedded.close();
    if (originalSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = originalSecret;
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
